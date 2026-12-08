import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  getDeezerArtist,
  getDeezerArtistTopTracks,
  getDeezerArtistAlbums,
  getDeezerAlbum,
  searchDeezer,
  makeTrackSlug,
  makeAlbumSlug,
} from "@/lib/music-services";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  let artist = await prisma.artist.findUnique({
    where: { slug },
    include: {
      albums: {
        select: { id: true, name: true, slug: true, image: true, releaseDate: true, albumType: true, totalTracks: true, deezerIdExt: true },
        orderBy: { releaseDate: "desc" },
      },
      _count: { select: { tracks: true } },
    },
  });

  if (!artist) {
    return NextResponse.json({ error: "Artist not found" }, { status: 404 });
  }

  // Backfill Spotify search URL if missing
  if (!artist.spotifyUrl) {
    const spotifyUrl = `https://open.spotify.com/search/${encodeURIComponent(artist.name)}`;
    await prisma.artist.update({ where: { id: artist.id }, data: { spotifyUrl } }).catch(() => {});
    (artist as typeof artist & { spotifyUrl: string }).spotifyUrl = spotifyUrl;
  }

  // Fetch proper artist photos from Deezer if missing or wrong (DB may have album art)
  const hasWrongImage = artist.image && !artist.image.includes("/images/artist/");
  if (artist.deezerIdExt && (!artist.imageLarge || !artist.image || hasWrongImage)) {
    const deezerArtist = await getDeezerArtist(parseInt(artist.deezerIdExt));
    if (deezerArtist) {
      const updates: Record<string, string> = {};
      if (!artist.imageLarge && deezerArtist.imageXl) updates.imageLarge = deezerArtist.imageXl;
      if ((!artist.image || hasWrongImage) && deezerArtist.image) updates.image = deezerArtist.image;
      if (Object.keys(updates).length > 0) {
        await prisma.artist.update({
          where: { id: artist.id },
          data: updates,
        }).catch(() => {});
        Object.assign(artist, updates);
      }
    }
  }

  // If artist data is sparse or albums lack metadata, enrich from Deezer
  const albumsMissingMeta = artist.albums.some((a) => !a.releaseDate || (a.albumType === "album" && a.totalTracks === 0));
  const albumImages = artist.albums.map((a) => a.image).filter(Boolean);
  const hasDuplicateArt = albumImages.length >= 2 && new Set(albumImages).size < albumImages.length;
  const needsEnrichment = artist._count.tracks <= 2 || artist.albums.length === 0 || albumsMissingMeta || hasDuplicateArt;
  if (needsEnrichment) {
    let deezerId = artist.deezerIdExt ? parseInt(artist.deezerIdExt) : null;

    // Find Deezer ID if missing — verify the name matches to avoid wrong-artist linking
    if (!deezerId) {
      const search = await searchDeezer(artist.name, artist.name);
      if (search.artistId) {
        const deezerArtist = await getDeezerArtist(search.artistId);
        if (deezerArtist && deezerArtist.name.toLowerCase() === artist.name.toLowerCase()) {
          deezerId = search.artistId;
          await prisma.artist.update({
            where: { id: artist.id },
            data: {
              deezerIdExt: String(search.artistId),
              deezerUrl: search.artistLink,
              ...(!artist.image && deezerArtist.image ? { image: deezerArtist.image } : {}),
              ...(!artist.imageLarge && deezerArtist.imageXl ? { imageLarge: deezerArtist.imageXl } : {}),
            },
          }).catch(() => {});
        }
      }
    }

    if (deezerId) {
      const [topTracks, albums] = await Promise.all([
        artist._count.tracks <= 2 ? getDeezerArtistTopTracks(deezerId) : Promise.resolve([]),
        artist.albums.length === 0 || albumsMissingMeta || hasDuplicateArt ? getDeezerArtistAlbums(deezerId) : Promise.resolve([]),
      ]);

      // Populate top tracks
      for (const dt of topTracks) {
        const trackSlug = makeTrackSlug(dt.title, artist.name);
        const existing = await prisma.track.findUnique({ where: { slug: trackSlug } });
        if (!existing) {
          // Ensure album exists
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

      // Populate albums — always update image from Deezer (authoritative source)
      for (const da of albums) {
        const albumSlug = makeAlbumSlug(da.title, artist.name);
        await prisma.album.upsert({
          where: { slug: albumSlug },
          update: {
            ...(da.cover ? { image: da.cover } : {}),
            ...(da.releaseDate ? { releaseDate: da.releaseDate } : {}),
            ...(da.nbTracks ? { totalTracks: da.nbTracks } : {}),
            ...(da.type ? { albumType: da.type } : {}),
            ...(da.id ? { deezerIdExt: String(da.id) } : {}),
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
      }

      // If artist albums list was empty but we still have duplicate art,
      // fetch each album individually by its deezerIdExt or search by name
      if (hasDuplicateArt && albums.length === 0) {
        await Promise.all(
          artist.albums.map(async (a) => {
            let albumDeezerId = a.deezerIdExt ? parseInt(a.deezerIdExt) : null;
            if (!albumDeezerId) {
              const search = await searchDeezer(a.name, artist.name);
              if (search.albumId) albumDeezerId = search.albumId;
            }
            if (!albumDeezerId) return;
            const deezerAlbum = await getDeezerAlbum(albumDeezerId);
            if (deezerAlbum?.cover) {
              await prisma.album.update({
                where: { id: a.id },
                data: {
                  image: deezerAlbum.cover,
                  ...(!a.deezerIdExt ? { deezerIdExt: String(albumDeezerId) } : {}),
                },
              }).catch(() => {});
            }
          })
        );
      }

      // Re-fetch enriched artist
      artist = await prisma.artist.findUnique({
        where: { slug },
        include: {
          albums: {
            select: { id: true, name: true, slug: true, image: true, releaseDate: true, albumType: true, totalTracks: true, deezerIdExt: true },
            orderBy: { releaseDate: "desc" },
          },
          _count: { select: { tracks: true } },
        },
      });
      if (!artist) {
        return NextResponse.json({ error: "Artist not found" }, { status: 404 });
      }
    }
  }

  return NextResponse.json({ artist });
}
