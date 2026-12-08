import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST() {
  const trackArtists = await prisma.trackArtist.deleteMany();
  const tracks = await prisma.track.deleteMany();
  const albums = await prisma.album.deleteMany();
  const artists = await prisma.artist.deleteMany();

  return NextResponse.json({
    deleted: {
      trackArtists: trackArtists.count,
      tracks: tracks.count,
      albums: albums.count,
      artists: artists.count,
    },
  });
}
