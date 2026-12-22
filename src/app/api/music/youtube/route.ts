import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { searchYouTubeVideo, type YouTubeSearchResult } from "@/lib/music-services";

const QUOTA_RESPONSE = { error: "YouTube API quota exhausted. Try again later.", quotaExhausted: true };

function respondWithSearchResult(result: YouTubeSearchResult) {
  if (result && "error" in result) {
    return NextResponse.json(QUOTA_RESPONSE, { status: 503 });
  }
  return NextResponse.json({ videoId: result?.videoId ?? null });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const trackId = searchParams.get("trackId");
  const trackName = searchParams.get("track");
  const artistName = searchParams.get("artist");

  if (trackId) {
    const track = await prisma.track.findUnique({
      where: { id: trackId },
      select: {
        id: true,
        name: true,
        youtubeVideoId: true,
        durationMs: true,
        artist: { select: { name: true } },
      },
    });

    if (!track) {
      if (trackName && artistName) {
        return respondWithSearchResult(await searchYouTubeVideo(trackName, artistName));
      }
      return NextResponse.json({ error: "Track not found" }, { status: 404 });
    }

    if (track.youtubeVideoId) {
      return NextResponse.json({ videoId: track.youtubeVideoId });
    }

    // If only trackId was provided (no track+artist hints), don't burn YouTube API quota
    // Return null so the client can resolve on-demand when the user clicks play
    if (!trackName || !artistName) {
      return NextResponse.json({ videoId: null });
    }

    const result = await searchYouTubeVideo(
      track.name,
      track.artist.name,
      track.durationMs
    );

    if (!result || "error" in result) {
      return respondWithSearchResult(result);
    }

    await prisma.track.update({
      where: { id: track.id },
      data: { youtubeVideoId: result.videoId },
    }).catch(() => {});

    return NextResponse.json({ videoId: result.videoId });
  }

  if (trackName && artistName) {
    return respondWithSearchResult(await searchYouTubeVideo(trackName, artistName));
  }

  return NextResponse.json({ error: "trackId or track+artist required" }, { status: 400 });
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
