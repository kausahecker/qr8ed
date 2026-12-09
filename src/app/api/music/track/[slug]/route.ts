import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  searchSpotifyTrack,
  enrichTrack,
  makeAlbumSlug,
  makeArtistSlug,
  getSpotifyIsrc,
} from "@/lib/music-services";

const trackInclude = {
  artist: { select: { id: true, name: true, slug: true, image: true, spotifyUrl: true, itunesUrl: true, deezerUrl: true } },
  album: { select: { id: true, name: true, slug: true, image: true, spotifyUrl: true, itunesUrl: true, deezerUrl: true } },
};
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const url = new URL(request.url);
  const hintTrack = url.searchParams.get("track");
  const hintArtist = url.searchParams.get("artist");

  let track = await prisma.track.findUnique({
    where: { slug },
    include: trackInclude,
  });

  if (!track) {
    track = await resolveTrackFromSlug(slug, hintTrack, hintArtist);
  } else if (hintTrack && hintArtist) {
    const nameMatch = track.name.toLowerCase().includes(hintTrack.toLowerCase())
      || hintTrack.toLowerCase().includes(track.name.toLowerCase());
    const artistMatch = track.artist.name.toLowerCase().includes(hintArtist.toLowerCase())
      || hintArtist.toLowerCase().includes(track.artist.name.toLowerCase());
    if (!nameMatch || !artistMatch) {
      track = await resolveTrackFromSlug(slug, hintTrack, hintArtist);
    }
  }

  if (!track) {
    return NextResponse.json({ error: "Track not found" }, { status: 404 });
  }

  // Backfill missing sources
  const missingServices = !track.spotifyUrl || !track.itunesUrl || !track.deezerUrl || !track.geniusUrl;
  if (missingServices) {
    const enriched = await enrichTrack(track.name, track.artist.name);
    const updates: Record<string, string | number> = {};
    if (!track.spotifyId && enriched.spotifyId) { updates.spotifyId = enriched.spotifyId; }
    if (!track.spotifyUrl && enriched.spotifyUrl) { updates.spotifyUrl = enriched.spotifyUrl; }
    if (!track.itunesUrl && enriched.itunesUrl) { updates.itunesUrl = enriched.itunesUrl; }
    if (!track.deezerUrl && enriched.deezerUrl) { updates.deezerUrl = enriched.deezerUrl; }
    if (!track.geniusUrl && enriched.geniusUrl) { updates.geniusUrl = enriched.geniusUrl; }
    if (!track.geniusId && enriched.geniusId) { updates.geniusId = enriched.geniusId; }
    if (!track.deezerIdExt && enriched.deezerIdExt) { updates.deezerIdExt = enriched.deezerIdExt; }
    if (!track.itunesId && enriched.itunesId) { updates.itunesId = enriched.itunesId; }
    if (!track.previewUrl && enriched.previewUrl) { updates.previewUrl = enriched.previewUrl; }
    if (!track.image && enriched.image) { updates.image = enriched.image; }
    if (!track.isrc && enriched.isrc) { updates.isrc = enriched.isrc; }
    if (Object.keys(updates).length > 0) {
      await prisma.track.update({ where: { id: track.id }, data: updates }).catch(() => {});
      Object.assign(track, updates);
    }
  }

  // Backfill ISRC from Spotify if still missing
  if (!track.isrc && track.spotifyId) {
    const isrc = await getSpotifyIsrc(track.spotifyId);
    if (isrc) {
      await prisma.track.update({ where: { id: track.id }, data: { isrc } }).catch(() => {});
      Object.assign(track, { isrc });
    }
  }

  return NextResponse.json({ track });
}

async function resolveTrackFromSlug(slug: string, hintTrack?: string | null, hintArtist?: string | null) {
  const query = hintTrack && hintArtist
    ? `${hintTrack} ${hintArtist}`
    : slug.replace(/-/g, " ");

  const sp = await searchSpotifyTrack(
    hintTrack ?? slug.replace(/-/g, " "),
    hintArtist ?? "",
  );
  if (!sp.id || !sp.artists.length) return null;

  const primaryArtist = sp.artists[0];
  const artistSlug = makeArtistSlug(primaryArtist.name);

  const trackName = sp.name ?? query;

  // Enrich from ALL sources using the real names Spotify identified
  const enriched = await enrichTrack(trackName, primaryArtist.name);

  const artist = await prisma.artist.upsert({
    where: { slug: artistSlug },
    update: {
      ...(primaryArtist.id ? { spotifyId: primaryArtist.id, spotifyUrl: primaryArtist.url } : {}),
      ...(enriched.deezerArtistId ? { deezerIdExt: enriched.deezerArtistId, deezerUrl: enriched.deezerArtistUrl } : {}),
      ...(enriched.itunesArtistId ? { itunesId: enriched.itunesArtistId, itunesUrl: enriched.itunesArtistUrl } : {}),
      ...(enriched.geniusArtistId ? { geniusId: enriched.geniusArtistId, geniusUrl: enriched.geniusArtistUrl } : {}),
    },
    create: {
      name: primaryArtist.name,
      slug: artistSlug,
      spotifyId: primaryArtist.id,
      spotifyUrl: primaryArtist.url,
      image: sp.artistImage ?? enriched.image,
      deezerIdExt: enriched.deezerArtistId,
      deezerUrl: enriched.deezerArtistUrl,
      itunesId: enriched.itunesArtistId,
      itunesUrl: enriched.itunesArtistUrl,
      geniusId: enriched.geniusArtistId,
      geniusUrl: enriched.geniusArtistUrl,
    },
  });

  let albumId: string | null = null;
  if (sp.albumName) {
    const albumSlug = makeAlbumSlug(sp.albumName, primaryArtist.name);
    const album = await prisma.album.upsert({
      where: { slug: albumSlug },
      update: {
        ...(sp.albumId ? { spotifyId: sp.albumId, spotifyUrl: sp.albumUrl } : {}),
        ...(enriched.deezerAlbumId ? { deezerIdExt: enriched.deezerAlbumId, deezerUrl: enriched.deezerAlbumUrl } : {}),
        ...(enriched.itunesAlbumId ? { itunesId: enriched.itunesAlbumId, itunesUrl: enriched.itunesAlbumUrl } : {}),
        ...(sp.albumImage ? { image: sp.albumImage } : {}),
      },
      create: {
        name: sp.albumName,
        slug: albumSlug,
        artistId: artist.id,
        image: sp.albumImage ?? enriched.image,
        releaseDate: sp.albumReleaseDate,
        totalTracks: sp.albumTotalTracks ?? 0,
        spotifyId: sp.albumId,
        spotifyUrl: sp.albumUrl,
        deezerIdExt: enriched.deezerAlbumId,
        deezerUrl: enriched.deezerAlbumUrl,
        itunesId: enriched.itunesAlbumId,
        itunesUrl: enriched.itunesAlbumUrl,
      },
    });
    albumId = album.id;
  }

  await prisma.track.upsert({
    where: { slug },
    update: {
      artistId: artist.id,
      albumId,
      spotifyId: sp.id,
      spotifyUrl: sp.url,
      itunesUrl: enriched.itunesUrl,
      deezerUrl: enriched.deezerUrl,
      deezerIdExt: enriched.deezerIdExt,
      itunesId: enriched.itunesId,
      geniusId: enriched.geniusId,
      geniusUrl: enriched.geniusUrl,
      ...(enriched.image ? { image: enriched.image } : {}),
      ...(enriched.previewUrl ? { previewUrl: enriched.previewUrl } : {}),
      ...(enriched.isrc ? { isrc: enriched.isrc } : {}),
    },
    create: {
      name: trackName,
      slug,
      artistId: artist.id,
      albumId,
      image: enriched.image,
      durationMs: sp.durationMs ?? enriched.durationMs ?? undefined,
      previewUrl: enriched.previewUrl,
      spotifyId: sp.id,
      spotifyUrl: sp.url,
      itunesUrl: enriched.itunesUrl,
      deezerUrl: enriched.deezerUrl,
      deezerIdExt: enriched.deezerIdExt,
      itunesId: enriched.itunesId,
      geniusId: enriched.geniusId,
      geniusUrl: enriched.geniusUrl,
      isrc: enriched.isrc,
    },
  });

  return prisma.track.findUnique({
    where: { slug },
    include: trackInclude,
  });
}
