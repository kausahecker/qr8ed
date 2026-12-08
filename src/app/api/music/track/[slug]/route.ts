import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const track = await prisma.track.findUnique({
    where: { slug },
    include: {
      artist: { select: { id: true, name: true, slug: true, image: true, spotifyUrl: true, itunesUrl: true, deezerUrl: true } },
      album: { select: { id: true, name: true, slug: true, image: true, spotifyUrl: true, itunesUrl: true, deezerUrl: true } },
    },
  });

  if (!track) {
    return NextResponse.json({ error: "Track not found" }, { status: 404 });
  }

  return NextResponse.json({ track });
}
