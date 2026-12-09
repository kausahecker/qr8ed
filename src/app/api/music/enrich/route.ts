import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { searchTrack, getTrack, searchArtist, getArtist } from "@/lib/audiometa";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const { trackId, artistId } = body as { trackId?: string; artistId?: string };

  if (trackId) {
    return enrichTrack(trackId);
  }
  if (artistId) {
    return enrichArtist(artistId);
  }

  return NextResponse.json({ error: "trackId or artistId required" }, { status: 400 });
}

async function enrichTrack(trackId: string) {
  const track = await prisma.track.findUnique({
    where: { id: trackId },
    include: { artist: { select: { name: true } } },
  });
  if (!track) return NextResponse.json({ error: "Track not found" }, { status: 404 });

  if (track.audioFeaturesUpdatedAt) {
    const age = Date.now() - track.audioFeaturesUpdatedAt.getTime();
    if (age < 7 * 24 * 60 * 60 * 1000) {
      return NextResponse.json({
        enriched: true,
        cached: true,
        track: {
          bpm: track.bpm,
          musicalKey: track.musicalKey,
          musicalMode: track.musicalMode,
          energy: track.energy,
          danceability: track.danceability,
          valence: track.valence,
          loudness: track.loudness,
          isrc: track.isrc,
        },
      });
    }
  }

  let amTrack = track.audioMetaId ? await getTrack(track.audioMetaId) : null;
  if (!amTrack) {
    amTrack = await searchTrack(track.name, track.artist.name);
  }

  if (!amTrack) {
    return NextResponse.json({ enriched: false, reason: "Not found on AudioMeta" });
  }

  const af = amTrack.audio_features;
  const data: Record<string, unknown> = {
    audioMetaId: amTrack.id,
    audioFeaturesUpdatedAt: new Date(),
  };

  if (amTrack.external_ids?.isrc) data.isrc = amTrack.external_ids.isrc;
  if (af?.tempo != null) data.bpm = af.tempo;
  if (af?.key != null) data.musicalKey = af.key;
  if (af?.mode != null) data.musicalMode = af.mode;
  if (af?.energy != null) data.energy = af.energy;
  if (af?.danceability != null) data.danceability = af.danceability;
  if (af?.valence != null) data.valence = af.valence;
  if (af?.loudness != null) data.loudness = af.loudness;

  await prisma.track.update({ where: { id: trackId }, data }).catch(() => {});

  return NextResponse.json({
    enriched: true,
    track: {
      bpm: af?.tempo ?? null,
      musicalKey: af?.key ?? null,
      musicalMode: af?.mode ?? null,
      energy: af?.energy ?? null,
      danceability: af?.danceability ?? null,
      valence: af?.valence ?? null,
      loudness: af?.loudness ?? null,
      isrc: amTrack.external_ids?.isrc ?? null,
    },
  });
}

async function enrichArtist(artistId: string) {
  const artist = await prisma.artist.findUnique({ where: { id: artistId } });
  if (!artist) return NextResponse.json({ error: "Artist not found" }, { status: 404 });

  if (artist.socialReachUpdatedAt) {
    const age = Date.now() - artist.socialReachUpdatedAt.getTime();
    if (age < 24 * 60 * 60 * 1000) {
      return NextResponse.json({
        enriched: true,
        cached: true,
        artist: {
          spotifyMonthlyListeners: artist.spotifyMonthlyListeners,
          spotifyFollowers: artist.spotifyFollowers,
          youtubeFollowers: artist.youtubeFollowers,
          instagramFollowers: artist.instagramFollowers,
          tiktokFollowers: artist.tiktokFollowers,
          soundcloudFollowers: artist.soundcloudFollowers,
        },
      });
    }
  }

  let amArtist = artist.audioMetaId ? await getArtist(artist.audioMetaId) : null;
  if (!amArtist) {
    amArtist = await searchArtist(artist.name);
    if (amArtist) {
      amArtist = await getArtist(amArtist.id);
    }
  }

  if (!amArtist) {
    return NextResponse.json({ enriched: false, reason: "Not found on AudioMeta" });
  }

  const stats = amArtist.stats;
  const data: Record<string, unknown> = {
    audioMetaId: amArtist.id,
    socialReachUpdatedAt: new Date(),
  };

  if (stats?.spotify?.monthly_listeners != null) data.spotifyMonthlyListeners = stats.spotify.monthly_listeners;
  if (stats?.spotify?.followers != null) data.spotifyFollowers = stats.spotify.followers;
  if (stats?.youtube?.followers != null) data.youtubeFollowers = stats.youtube.followers;
  if (stats?.instagram?.followers != null) data.instagramFollowers = stats.instagram.followers;
  if (stats?.tiktok?.followers != null) data.tiktokFollowers = stats.tiktok.followers;
  if (stats?.soundcloud?.followers != null) data.soundcloudFollowers = stats.soundcloud.followers;

  if (!artist.bio && amArtist.bio) data.bio = amArtist.bio;

  await prisma.artist.update({ where: { id: artistId }, data }).catch(() => {});

  return NextResponse.json({
    enriched: true,
    artist: {
      spotifyMonthlyListeners: stats?.spotify?.monthly_listeners ?? null,
      spotifyFollowers: stats?.spotify?.followers ?? null,
      youtubeFollowers: stats?.youtube?.followers ?? null,
      instagramFollowers: stats?.instagram?.followers ?? null,
      tiktokFollowers: stats?.tiktok?.followers ?? null,
      soundcloudFollowers: stats?.soundcloud?.followers ?? null,
    },
  });
}
