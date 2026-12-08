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

  // Backfill Spotify search URL if missing
  if (!track.spotifyUrl) {
    const spotifyUrl = `https://open.spotify.com/search/${encodeURIComponent(`${track.name} ${track.artist.name}`)}`;
    await prisma.track.update({ where: { id: track.id }, data: { spotifyUrl } }).catch(() => {});
    (track as typeof track & { spotifyUrl: string }).spotifyUrl = spotifyUrl;
  }

  return NextResponse.json({ track });
}
