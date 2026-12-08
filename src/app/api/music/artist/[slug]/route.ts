import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  searchSpotifyArtist,
  getSpotifyArtist,
  getSpotifyArtistAlbums,
  searchSpotifyAlbum,
  getDeezerArtist,
  getDeezerArtistTopTracks,
  getDeezerArtistAlbums,
  getDeezerAlbum,
  searchDeezer,
  searchItunes,
  searchGenius,
  makeTrackSlug,
  makeAlbumSlug,
} from "@/lib/music-services";

export const maxDuration = 60;

const albumSelect = {
  id: true, name: true, slug: true, image: true, releaseDate: true,
  albumType: true, totalTracks: true, deezerIdExt: true, spotifyId: true, spotifyUrl: true,
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  let artist = await prisma.artist.findUnique({
    where: { slug },
    include: {
      albums: { select: albumSelect, orderBy: { releaseDate: "desc" } },
      _count: { select: { tracks: true } },
    },
  });

  if (!artist) {
    const name = slug.replace(/-/g, " ");
    const sp = await searchSpotifyArtist(name);
    if (sp.id) {
      await prisma.artist.upsert({
        where: { slug },
        update: { spotifyId: sp.id, spotifyUrl: sp.url, ...(sp.image ? { image: sp.image } : {}), ...(sp.imageLarge ? { imageLarge: sp.imageLarge } : {}), ...(sp.genres.length > 0 ? { genres: sp.genres } : {}) },
        create: { name, slug, spotifyId: sp.id, spotifyUrl: sp.url, image: sp.image, imageLarge: sp.imageLarge, genres: sp.genres },
      });
      artist = await prisma.artist.findUnique({
        where: { slug },
        include: {
          albums: { select: albumSelect, orderBy: { releaseDate: "desc" } },
          _count: { select: { tracks: true } },
        },
      });
    }
  }

  if (!artist) {
    return NextResponse.json({ error: "Artist not found" }, { status: 404 });
  }

  try {
  // --- 1. Spotify: primary source for artist info ---
  if (!artist.spotifyId) {
    const sp = await searchSpotifyArtist(artist.name);
    if (sp.id) {
      const updates: Record<string, unknown> = {
        spotifyId: sp.id,
        spotifyUrl: sp.url,
      };
      if (!artist.image && sp.image) updates.image = sp.image;
      if (!artist.imageLarge && sp.imageLarge) updates.imageLarge = sp.imageLarge;
      if (artist.genres.length === 0 && sp.genres.length > 0) updates.genres = sp.genres;
      await prisma.artist.update({ where: { id: artist.id }, data: updates }).catch(() => {});
      Object.assign(artist, updates);
    }
  }

  // Fetch artist images from Spotify if still missing
  if (artist.spotifyId && (!artist.image || !artist.imageLarge)) {
    const sp = await getSpotifyArtist(artist.spotifyId);
    if (sp) {
      const updates: Record<string, string> = {};
      if (!artist.image && sp.image) updates.image = sp.image;
      if (!artist.imageLarge && sp.imageLarge) updates.imageLarge = sp.imageLarge;
      if (Object.keys(updates).length > 0) {
        await prisma.artist.update({ where: { id: artist.id }, data: updates }).catch(() => {});
        Object.assign(artist, updates);
      }
    }
  }

  // --- 2. Deezer fallback for artist images ---
  if (!artist.image || !artist.imageLarge) {
    let deezerId = artist.deezerIdExt ? parseInt(artist.deezerIdExt) : null;
    if (!deezerId) {
      const search = await searchDeezer(artist.name, artist.name);
      if (search.artistId) {
        deezerId = search.artistId;
        await prisma.artist.update({
          where: { id: artist.id },
          data: { deezerIdExt: String(deezerId), deezerUrl: search.artistLink },
        }).catch(() => {});
        Object.assign(artist, { deezerIdExt: String(deezerId), deezerUrl: search.artistLink });
      }
    }
    if (deezerId) {
      const deezerArtist = await getDeezerArtist(deezerId);
      if (deezerArtist) {
        const updates: Record<string, string> = {};
        if (!artist.image && deezerArtist.image) updates.image = deezerArtist.image;
        if (!artist.imageLarge && deezerArtist.imageXl) updates.imageLarge = deezerArtist.imageXl;
        if (Object.keys(updates).length > 0) {
          await prisma.artist.update({ where: { id: artist.id }, data: updates }).catch(() => {});
          Object.assign(artist, updates);
        }
      }
    }
  }

  // --- 2b. Backfill iTunes + Genius artist URLs ---
  if (!artist.itunesUrl || !artist.geniusUrl) {
    const [itunes, genius] = await Promise.all([
      !artist.itunesUrl ? searchItunes(artist.name, artist.name) : Promise.resolve({ artworkUrl: null, trackViewUrl: null, collectionId: null, collectionViewUrl: null, artistId: null, artistViewUrl: null }),
      !artist.geniusUrl ? searchGenius(artist.name, artist.name) : Promise.resolve({ id: null, url: null, artistId: null, artistUrl: null }),
    ]);
    const artistUpdates: Record<string, string> = {};
    if (!artist.itunesUrl && itunes.artistViewUrl) artistUpdates.itunesUrl = itunes.artistViewUrl;
    if (!artist.itunesId && itunes.artistId) artistUpdates.itunesId = String(itunes.artistId);
    if (!artist.geniusUrl && genius.artistUrl) artistUpdates.geniusUrl = genius.artistUrl;
    if (!artist.geniusId && genius.artistId) artistUpdates.geniusId = String(genius.artistId);
    if (Object.keys(artistUpdates).length > 0) {
      await prisma.artist.update({ where: { id: artist.id }, data: artistUpdates }).catch(() => {});
      Object.assign(artist, artistUpdates);
    }
  }

  // --- 3. Album enrichment: Spotify first, Deezer fallback ---
  const albumsMissingMeta = artist.albums.some((a) => !a.releaseDate || (a.albumType === "album" && a.totalTracks === 0));
  const albumImages = artist.albums.map((a) => a.image).filter(Boolean);
  const hasDuplicateArt = albumImages.length >= 2 && new Set(albumImages).size < albumImages.length;
  const needsAlbumEnrichment = artist.albums.length === 0 || albumsMissingMeta || hasDuplicateArt;

  const BATCH = 10;
  let spotifyAlbums: Awaited<ReturnType<typeof getSpotifyArtistAlbums>> = [];
  if (artist.spotifyId) {
    spotifyAlbums = await getSpotifyArtistAlbums(artist.spotifyId);
  }

  // Always sync Spotify albums to DB (ensures completeness on every visit)
  if (spotifyAlbums.length > 0) {
    for (let i = 0; i < spotifyAlbums.length; i += BATCH) {
      await Promise.all(spotifyAlbums.slice(i, i + BATCH).map((sa) => {
        const albumSlug = makeAlbumSlug(sa.name, artist.name);
        return prisma.album.upsert({
          where: { slug: albumSlug },
          update: {
            ...(sa.image ? { image: sa.image } : {}),
            ...(sa.releaseDate ? { releaseDate: sa.releaseDate } : {}),
            ...(sa.totalTracks ? { totalTracks: sa.totalTracks } : {}),
            ...(sa.albumType ? { albumType: sa.albumType } : {}),
            spotifyId: sa.id,
            spotifyUrl: sa.url,
          },
          create: {
            name: sa.name,
            slug: albumSlug,
            artistId: artist.id,
            image: sa.image,
            releaseDate: sa.releaseDate,
            totalTracks: sa.totalTracks,
            albumType: sa.albumType,
            spotifyId: sa.id,
            spotifyUrl: sa.url,
          },
        }).catch(() => {});
      }));
    }
  }

  if (needsAlbumEnrichment) {
    if (spotifyAlbums.length === 0) {
      // Deezer fallback for album list
      let deezerId = artist.deezerIdExt ? parseInt(artist.deezerIdExt) : null;
      if (deezerId) {
        const deezerAlbums = await getDeezerArtistAlbums(deezerId);
        for (let i = 0; i < deezerAlbums.length; i += BATCH) {
          await Promise.all(deezerAlbums.slice(i, i + BATCH).map((da) => {
            const albumSlug = makeAlbumSlug(da.title, artist.name);
            return prisma.album.upsert({
              where: { slug: albumSlug },
              update: {
                ...(da.cover ? { image: da.cover } : {}),
                ...(da.releaseDate ? { releaseDate: da.releaseDate } : {}),
                ...(da.nbTracks ? { totalTracks: da.nbTracks } : {}),
                ...(da.type ? { albumType: da.type } : {}),
                deezerIdExt: String(da.id),
                ...(da.link ? { deezerUrl: da.link } : {}),
              },
              create: {
                name: da.title,
                slug: albumSlug,
                artistId: artist.id,
                image: da.cover,
                releaseDate: da.releaseDate,
                totalTracks: da.nbTracks,
                albumType: da.type,
                deezerIdExt: String(da.id),
                ...(da.link ? { deezerUrl: da.link } : {}),
              },
            }).catch(() => {});
          }));
        }

        // Individual album fetch for duplicate art when artist albums list was empty
        if (hasDuplicateArt && deezerAlbums.length === 0) {
          await Promise.all(
            artist.albums.map(async (a) => {
              let albumDeezerId = a.deezerIdExt ? parseInt(a.deezerIdExt) : null;
              if (!albumDeezerId) {
                const search = await searchDeezer(a.name, artist!.name);
                if (search.albumId) albumDeezerId = search.albumId;
              }
              if (!albumDeezerId) return;
              const deezerAlbum = await getDeezerAlbum(albumDeezerId);
              if (deezerAlbum?.cover) {
                await prisma.album.update({
                  where: { id: a.id },
                  data: { image: deezerAlbum.cover, ...(!a.deezerIdExt ? { deezerIdExt: String(albumDeezerId) } : {}) },
                }).catch(() => {});
              }
            })
          );
        }
      }
    }

    // Fix duplicate art via Spotify individual album search when albums exist but share images
    if (hasDuplicateArt) {
      const refreshed = await prisma.album.findMany({ where: { artistId: artist.id }, select: { id: true, name: true, image: true, spotifyId: true } });
      const imgs = refreshed.map((a) => a.image).filter(Boolean);
      const stillDuplicate = imgs.length >= 2 && new Set(imgs).size < imgs.length;
      if (stillDuplicate) {
        await Promise.all(
          refreshed.map(async (a) => {
            if (a.spotifyId) return;
            const sp = await searchSpotifyAlbum(a.name, artist!.name);
            if (sp.id && sp.image) {
              await prisma.album.update({
                where: { id: a.id },
                data: { image: sp.image, spotifyId: sp.id, spotifyUrl: sp.url },
              }).catch(() => {});
            }
          })
        );
      }
    }
  }

  // --- 4. Top tracks population (Deezer for preview URLs) ---
  if (artist._count.tracks <= 2) {
    let deezerId = artist.deezerIdExt ? parseInt(artist.deezerIdExt) : null;
    if (!deezerId) {
      const search = await searchDeezer(artist.name, artist.name);
      if (search.artistId) {
        deezerId = search.artistId;
        if (!artist.deezerIdExt) {
          await prisma.artist.update({
            where: { id: artist.id },
            data: { deezerIdExt: String(deezerId), deezerUrl: search.artistLink },
          }).catch(() => {});
        }
      }
    }
    if (deezerId) {
      const topTracks = await getDeezerArtistTopTracks(deezerId);
      for (const dt of topTracks) {
        const trackSlug = makeTrackSlug(dt.title, artist.name);
        const existing = await prisma.track.findUnique({ where: { slug: trackSlug } });
        if (!existing) {
          let albumId: string | null = null;
          if (dt.album) {
            const albumSlug = makeAlbumSlug(dt.album.title, artist.name);
            const albumRec = await prisma.album.upsert({
              where: { slug: albumSlug },
              update: {},
              create: {
                name: dt.album.title,
                slug: albumSlug,
                artistId: artist.id,
                image: dt.album.cover,
                deezerIdExt: String(dt.album.id),
              },
            }).catch(() => null);
            albumId = albumRec?.id ?? null;
          }
          await prisma.track.create({
            data: {
              name: dt.title,
              slug: trackSlug,
              artistId: artist.id,
              albumId,
              image: dt.album?.cover,
              durationMs: dt.duration * 1000,
              previewUrl: dt.preview || null,
              deezerIdExt: String(dt.id),
            },
          }).catch(() => {});
        }
      }
    }
  }

  // --- 5. Validate album ownership: only remove albums with a wrong spotifyId ---
  if (spotifyAlbums.length > 0) {
    const validSpotifyIds = new Set(spotifyAlbums.map((a) => a.id));
    const dbAlbums = await prisma.album.findMany({
      where: { artistId: artist.id },
      select: { id: true, slug: true, spotifyId: true },
    });
    for (const dbAlbum of dbAlbums) {
      // Only remove if the album has a spotifyId that doesn't belong to this artist
      if (dbAlbum.spotifyId && !validSpotifyIds.has(dbAlbum.spotifyId)) {
        await prisma.album.delete({ where: { id: dbAlbum.id } }).catch(() => {});
      }
    }
  }

  } catch (e) {
    console.error("Artist enrichment error:", e);
  }

  // --- 6. Re-fetch enriched artist ---
  artist = await prisma.artist.findUnique({
    where: { slug },
    include: {
      albums: { select: albumSelect, orderBy: { releaseDate: "desc" } },
      _count: { select: { tracks: true } },
    },
  });
  if (!artist) {
    return NextResponse.json({ error: "Artist not found" }, { status: 404 });
  }

  return NextResponse.json({ artist });
}
