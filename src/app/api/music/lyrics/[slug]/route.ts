import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getGeniusLyrics } from "@/lib/music-services";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const track = await prisma.track.findUnique({
    where: { slug },
    select: { geniusUrl: true },
  });

  if (!track?.geniusUrl) {
    return NextResponse.json({ lyrics: null });
  }

  const lyrics = await getGeniusLyrics(track.geniusUrl);
  return NextResponse.json({ lyrics });
}
