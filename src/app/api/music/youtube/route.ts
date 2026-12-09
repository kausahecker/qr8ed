import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { searchYouTubeVideo, getSpotifyIsrc } from "@/lib/music-services";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const trackId = searchParams.get("trackId");

  if (!trackId) {
    return NextResponse.json({ error: "trackId required" }, { status: 400 });
  }

  const track = await prisma.track.findUnique({
    where: { id: trackId },
    select: {
      id: true,
      name: true,
      spotifyId: true,
      isrc: true,
      youtubeVideoId: true,
      durationMs: true,
      artist: { select: { name: true } },
    },
  });

  if (!track) {
    return NextResponse.json({ error: "Track not found" }, { status: 404 });
  }

  // Return cached YouTube video ID
  if (track.youtubeVideoId) {
    return NextResponse.json({ videoId: track.youtubeVideoId });
  }

  // Backfill ISRC if missing
  let isrc = track.isrc;
  if (!isrc && track.spotifyId) {
    isrc = await getSpotifyIsrc(track.spotifyId);
    if (isrc) {
      await prisma.track.update({ where: { id: track.id }, data: { isrc } }).catch(() => {});
    }
  }

  // Search YouTube
  const videoId = await searchYouTubeVideo(
    track.name,
    track.artist.name,
    isrc,
    track.durationMs
  );

  if (!videoId) {
    return NextResponse.json({ videoId: null });
  }

  // Cache in DB
  await prisma.track.update({
    where: { id: track.id },
    data: { youtubeVideoId: videoId },
  }).catch(() => {});

  return NextResponse.json({ videoId });
}

export async function POST(request: Request) {
  const body = await request.json();
  const { trackId, videoId } = body;

  if (!trackId || !videoId) {
    return NextResponse.json({ error: "trackId and videoId required" }, { status: 400 });
  }

  // Extract video ID from various YouTube URL formats
  const extractedId = extractVideoId(videoId);
  if (!extractedId) {
    return NextResponse.json({ error: "Invalid YouTube URL or video ID" }, { status: 400 });
  }

  await prisma.track.update({
    where: { id: trackId },
    data: { youtubeVideoId: extractedId },
  });

  return NextResponse.json({ videoId: extractedId });
}

function extractVideoId(input: string): string | null {
  const trimmed = input.trim();

  // Plain video ID (11 chars)
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  // YouTube URLs
  const patterns = [
    /(?:youtube\.com\/watch\?.*v=|youtu\.be\/|youtube\.com\/embed\/|music\.youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
  ];
  for (const p of patterns) {
    const m = trimmed.match(p);
    if (m) return m[1];
  }

  return null;
}
