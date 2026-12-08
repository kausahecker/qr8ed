import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getLrcLibLyrics, getGeniusLyrics, getGoogleLyrics } from "@/lib/music-services";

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

  // Try LRCLIB first (most reliable, free API)
  const lrcLib = await getLrcLibLyrics(track.name, track.artist.name);
  if (lrcLib) return NextResponse.json({ lyrics: lrcLib });

  // Try Genius
  if (track.geniusUrl) {
    const genius = await getGeniusLyrics(track.geniusUrl);
    if (genius) return NextResponse.json({ lyrics: genius });
  }

  // Fallback to Google lyrics
  const google = await getGoogleLyrics(track.name, track.artist.name);
  return NextResponse.json({ lyrics: google });
}
