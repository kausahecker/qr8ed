import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getGeniusLyrics, getGoogleLyrics } from "@/lib/music-services";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const track = await prisma.track.findUnique({
    where: { slug },
    select: { name: true, geniusUrl: true, artist: { select: { name: true } } },
  });

  if (!track) {
    return NextResponse.json({ lyrics: null });
  }

  // Try Genius first
  if (track.geniusUrl) {
    const lyrics = await getGeniusLyrics(track.geniusUrl);
    if (lyrics) return NextResponse.json({ lyrics });
  }

  // Fallback to Google lyrics
  const lyrics = await getGoogleLyrics(track.name, track.artist.name);
  return NextResponse.json({ lyrics });
}
