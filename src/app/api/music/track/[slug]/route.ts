import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  searchSpotifyTrack,
  searchDeezer,
  makeAlbumSlug,
  makeArtistSlug,
} from "@/lib/music-services";

const trackInclude = {
  artist: { select: { id: true, name: true, slug: true, image: true, spotifyUrl: true, itunesUrl: true, deezerUrl: true } },
  album: { select: { id: true, name: true, slug: true, image: true, spotifyUrl: true, itunesUrl: true, deezerUrl: true } },
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  let track = await prisma.track.findUnique({
    where: { slug },
    include: trackInclude,
  });

  if (!track) {
    track = await resolveTrackFromSlug(slug);
  }

  if (!track) {
    return NextResponse.json({ error: "Track not found" }, { status: 404 });
  }

  // Backfill Spotify search URL if missing
  if (!track.spotifyUrl) {
    const spotifyUrl = `https://open.spotify.com/search/${encodeURIComponent(`${track.name} ${track.artist.name}`)}`;
    await prisma.track.update({ where: { id: track.id }, data: { spotifyUrl } }).catch(() => {});
    (track as typeof track & { spotifyUrl: string }).spotifyUrl = spotifyUrl;
  }

  return NextResponse.json({ track });
}

async function resolveTrackFromSlug(slug: string) {
  const query = slug.replace(/-/g, " ");

  const sp = await searchSpotifyTrack(query, "");
  if (!sp.id || !sp.artists.length) return null;

  const primaryArtist = sp.artists[0];
  const artistSlug = makeArtistSlug(primaryArtist.name);
  const artist = await prisma.artist.upsert({
    where: { slug: artistSlug },
    update: {
      ...(primaryArtist.id ? { spotifyId: primaryArtist.id, spotifyUrl: primaryArtist.url } : {}),
    },
    create: {
      name: primaryArtist.name,
      slug: artistSlug,
      spotifyId: primaryArtist.id,
      spotifyUrl: primaryArtist.url,
      image: sp.artistImage,
    },
  });

  let albumId: string | null = null;
  if (sp.albumName) {
    const albumSlug = makeAlbumSlug(sp.albumName, primaryArtist.name);
    const album = await prisma.album.upsert({
      where: { slug: albumSlug },
      update: {
        ...(sp.albumId ? { spotifyId: sp.albumId, spotifyUrl: sp.albumUrl } : {}),
        ...(sp.albumImage ? { image: sp.albumImage } : {}),
      },
      create: {
        name: sp.albumName,
        slug: albumSlug,
        artistId: artist.id,
        image: sp.albumImage,
        releaseDate: sp.albumReleaseDate,
        totalTracks: sp.albumTotalTracks ?? 0,
        spotifyId: sp.albumId,
        spotifyUrl: sp.albumUrl,
      },
    });
    albumId = album.id;
  }

  let deezerPreview: string | null = null;
  let deezerIdExt: string | null = null;
  const dz = await searchDeezer(query, primaryArtist.name);
  if (dz.id) {
    deezerPreview = dz.previewUrl;
    deezerIdExt = String(dz.id);
  }

  await prisma.track.upsert({
    where: { slug },
    update: {
      artistId: artist.id,
      albumId,
      ...(sp.id ? { spotifyId: sp.id, spotifyUrl: sp.url } : {}),
      ...(sp.image ? { image: sp.image } : {}),
      ...(deezerPreview ? { previewUrl: deezerPreview } : {}),
      ...(deezerIdExt ? { deezerIdExt } : {}),
    },
    create: {
      name: query,
      slug,
      artistId: artist.id,
      albumId,
      image: sp.image,
      durationMs: sp.durationMs ?? undefined,
      previewUrl: deezerPreview ?? sp.previewUrl,
      spotifyId: sp.id,
      spotifyUrl: sp.url,
      deezerIdExt,
    },
  });

  return prisma.track.findUnique({
    where: { slug },
    include: trackInclude,
  });
}
