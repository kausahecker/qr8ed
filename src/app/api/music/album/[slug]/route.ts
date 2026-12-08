import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getDeezerAlbum, makeTrackSlug, searchDeezer } from "@/lib/music-services";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  let album = await prisma.album.findUnique({
    where: { slug },
    include: {
      artist: { select: { id: true, name: true, slug: true, image: true } },
      tracks: {
        select: { id: true, name: true, slug: true, image: true, durationMs: true, previewUrl: true, artist: { select: { name: true, slug: true } } },
        orderBy: { id: "asc" },
      },
    },
  });

  if (!album) {
    return NextResponse.json({ error: "Album not found" }, { status: 404 });
  }

  // Backfill Spotify search URL if missing
  if (!album.spotifyUrl) {
    const spotifyUrl = `https://open.spotify.com/search/${encodeURIComponent(`${album.name} ${album.artist.name}`)}`;
    await prisma.album.update({ where: { id: album.id }, data: { spotifyUrl } }).catch(() => {});
    (album as typeof album & { spotifyUrl: string }).spotifyUrl = spotifyUrl;
  }

  // If album has no tracks, try to populate from Deezer
  if (album.tracks.length === 0) {
    let deezerId = album.deezerIdExt ? parseInt(album.deezerIdExt) : null;

    // If no Deezer ID, try to find one
    if (!deezerId) {
      const search = await searchDeezer(album.name, album.artist.name);
      if (search.albumId) {
        deezerId = search.albumId;
        await prisma.album.update({
          where: { id: album.id },
          data: {
            deezerIdExt: String(search.albumId),
            deezerUrl: search.albumLink,
          },
        }).catch(() => {});
      }
    }

    if (deezerId) {
      const deezerAlbum = await getDeezerAlbum(deezerId);
      if (deezerAlbum && deezerAlbum.tracks.length > 0) {
        // Update album metadata if missing
        const albumUpdate: Record<string, string | number> = {};
        if (!album.image && deezerAlbum.cover) albumUpdate.image = deezerAlbum.cover;
        if (!album.releaseDate && deezerAlbum.releaseDate) albumUpdate.releaseDate = deezerAlbum.releaseDate;
        if (album.totalTracks === 0) albumUpdate.totalTracks = deezerAlbum.nbTracks;
        if (Object.keys(albumUpdate).length > 0) {
          await prisma.album.update({ where: { id: album.id }, data: albumUpdate }).catch(() => {});
        }

        // Create tracks in DB
        for (const dt of deezerAlbum.tracks) {
          const trackSlug = makeTrackSlug(dt.title, album.artist.name);
          await prisma.track.upsert({
            where: { slug: trackSlug },
            update: {},
            create: {
              name: dt.title,
              slug: trackSlug,
              artistId: album.artist.id,
              albumId: album.id,
              image: deezerAlbum.cover,
              durationMs: dt.duration * 1000,
              previewUrl: dt.preview || null,
              deezerIdExt: String(dt.id),
            },
          }).catch(() => {});
        }

        // Re-fetch with populated tracks
        album = await prisma.album.findUnique({
          where: { slug },
          include: {
            artist: { select: { id: true, name: true, slug: true, image: true } },
            tracks: {
              select: { id: true, name: true, slug: true, image: true, durationMs: true, previewUrl: true, artist: { select: { name: true, slug: true } } },
              orderBy: { id: "asc" },
            },
          },
        });
        if (!album) {
          return NextResponse.json({ error: "Album not found" }, { status: 404 });
        }
      }
    }
  }

  return NextResponse.json({ album });
}
