import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  searchSpotifyArtist,
  getSpotifyArtist,
  getSpotifyArtistAlbums,
  getItunesArtistAlbums,
  searchItunesAlbum,
  getDeezerArtist,
  getDeezerArtistTopTracks,
  getDeezerArtistAlbums,
  getDeezerAlbum,
  searchDeezer,
  searchItunes,
  searchGenius,
  searchGeniusArtist,
  getGeniusArtistAlbums,
  getGeniusArtistSongs,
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

  const { searchParams } = new URL(_request.url);
  const hintSpotifyId = searchParams.get("spotifyId");

  if (!artist) {
    const name = slug.replace(/-/g, " ");

    let sp;
    if (hintSpotifyId) {
      const full = await getSpotifyArtist(hintSpotifyId);
      sp = full ? { id: hintSpotifyId, url: full.url, image: full.image, imageLarge: full.imageLarge, genres: full.genres } : await searchSpotifyArtist(name);
    } else {
      sp = await searchSpotifyArtist(name);
    }
    if (sp.id) {
      await prisma.artist.upsert({
        where: { slug },
        update: { spotifyId: sp.id, spotifyUrl: sp.url, ...(sp.image ? { image: sp.image } : {}), ...(sp.imageLarge ? { imageLarge: sp.imageLarge } : {}), ...(sp.genres && sp.genres.length > 0 ? { genres: sp.genres } : {}) },
        create: { name, slug, spotifyId: sp.id, spotifyUrl: sp.url, image: sp.image, imageLarge: sp.imageLarge, genres: sp.genres ?? [] },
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

  if (artist && hintSpotifyId && artist.spotifyId !== hintSpotifyId) {
    const full = await getSpotifyArtist(hintSpotifyId);
    if (full) {
      await prisma.album.deleteMany({ where: { artistId: artist.id } }).catch(() => {});
      await prisma.track.deleteMany({ where: { artistId: artist.id } }).catch(() => {});
      await prisma.artist.update({
        where: { id: artist.id },
        data: {
          spotifyId: hintSpotifyId,
          spotifyUrl: full.url,
          image: full.image,
          imageLarge: full.imageLarge,
          genres: full.genres ?? [],
          deezerIdExt: null,
          deezerUrl: null,
          itunesId: null,
          itunesUrl: null,
          geniusId: null,
          geniusUrl: null,
        },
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

  // --- 2. Deezer fallback for artist images (only if already linked, never search by name) ---
  if ((!artist.image || !artist.imageLarge) && artist.deezerIdExt) {
    const deezerArtist = await getDeezerArtist(parseInt(artist.deezerIdExt));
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

  // --- 2b. Backfill Genius artist link ---
  if (!artist.geniusId) {
    const ga = await searchGeniusArtist(artist.name);
    if (ga.id) {
      await prisma.artist.update({ where: { id: artist.id }, data: { geniusId: String(ga.id), geniusUrl: ga.url } }).catch(() => {});
      Object.assign(artist, { geniusId: String(ga.id), geniusUrl: ga.url });
    }
  }

  // --- 3. Album enrichment: Genius primary, Spotify backup, then iTunes/Deezer ---
  const BATCH = 10;
  let albumsPopulated = artist.albums.length > 0;

  // Step 0: Genius albums (primary — no rate limiting issues)
  if (!albumsPopulated && artist.geniusId) {
    const geniusAlbums = await getGeniusArtistAlbums(parseInt(artist.geniusId));
    if (geniusAlbums.length > 0) {
      albumsPopulated = true;
      for (let i = 0; i < geniusAlbums.length; i += BATCH) {
        await Promise.all(geniusAlbums.slice(i, i + BATCH).map((ga) => {
          const albumSlug = makeAlbumSlug(ga.name, artist!.name);
          return prisma.album.upsert({
            where: { slug: albumSlug },
            update: {
              ...(ga.image ? { image: ga.image } : {}),
              ...(ga.releaseDate ? { releaseDate: ga.releaseDate } : {}),
            },
            create: {
              name: ga.name,
              slug: albumSlug,
              artistId: artist!.id,
              image: ga.image,
              releaseDate: ga.releaseDate,
            },
          }).catch(() => {});
        }));
      }
    }
  }

  // Step 1: Spotify albums (backup — enrich with spotifyId, images, track counts)
  if (artist.spotifyId) {
    const spotifyAlbums = await getSpotifyArtistAlbums(artist.spotifyId);
    if (spotifyAlbums.length > 0) {
      albumsPopulated = true;
      for (let i = 0; i < spotifyAlbums.length; i += BATCH) {
        await Promise.all(spotifyAlbums.slice(i, i + BATCH).map((sa) => {
          const albumSlug = makeAlbumSlug(sa.name, artist!.name);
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
              artistId: artist!.id,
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
  }

  // Step 2: iTunes fallback (only use existing itunesId)
  if (!albumsPopulated && artist.itunesId) {
    const itunesAlbums = await getItunesArtistAlbums(parseInt(artist.itunesId));
    if (itunesAlbums.length > 0) {
      albumsPopulated = true;
      for (let i = 0; i < itunesAlbums.length; i += BATCH) {
        await Promise.all(itunesAlbums.slice(i, i + BATCH).map((ia) => {
          const albumSlug = makeAlbumSlug(ia.name, artist!.name);
          return prisma.album.upsert({
            where: { slug: albumSlug },
            update: {
              ...(ia.artworkUrl ? { image: ia.artworkUrl } : {}),
              ...(ia.releaseDate ? { releaseDate: ia.releaseDate } : {}),
              ...(ia.trackCount ? { totalTracks: ia.trackCount } : {}),
              itunesId: String(ia.collectionId),
            },
            create: {
              name: ia.name,
              slug: albumSlug,
              artistId: artist!.id,
              image: ia.artworkUrl,
              releaseDate: ia.releaseDate,
              totalTracks: ia.trackCount,
              itunesId: String(ia.collectionId),
            },
          }).catch(() => {});
        }));
      }
    }
  }

  // Step 3: Deezer fallback (only if already linked)
  if (!albumsPopulated && artist.deezerIdExt) {
    const deezerId = parseInt(artist.deezerIdExt);
    if (deezerId) {
      const deezerAlbums = await getDeezerArtistAlbums(deezerId);
      for (let i = 0; i < deezerAlbums.length; i += BATCH) {
        await Promise.all(deezerAlbums.slice(i, i + BATCH).map((da) => {
          const albumSlug = makeAlbumSlug(da.title, artist!.name);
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
              artistId: artist!.id,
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
    }
  }

  // --- 4. Top tracks population (Deezer for preview URLs, only if already linked) ---
  if (artist._count.tracks <= 2 && artist.deezerIdExt) {
    const deezerId = parseInt(artist.deezerIdExt);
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

  // --- 5. Validate album ownership: only remove albums with a wrong itunesId ---
  if (itunesAlbums.length > 3) {
    const validItunesIds = new Set(itunesAlbums.map((a) => String(a.collectionId)));
    const dbAlbums = await prisma.album.findMany({
      where: { artistId: artist.id },
      select: { id: true, slug: true, itunesId: true },
    });
    for (const dbAlbum of dbAlbums) {
      if (dbAlbum.itunesId && !validItunesIds.has(dbAlbum.itunesId)) {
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

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const artist = await prisma.artist.findUnique({ where: { slug }, select: { id: true } });
  if (!artist) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const trackIds = (await prisma.track.findMany({ where: { artistId: artist.id }, select: { id: true } })).map(t => t.id);
  if (trackIds.length > 0) {
    await prisma.trackArtist.deleteMany({ where: { trackId: { in: trackIds } } }).catch(() => {});
  }
  await prisma.track.deleteMany({ where: { artistId: artist.id } }).catch(() => {});
  await prisma.album.deleteMany({ where: { artistId: artist.id } }).catch(() => {});
  await prisma.artist.delete({ where: { id: artist.id } });
  return NextResponse.json({ deleted: true });
}
