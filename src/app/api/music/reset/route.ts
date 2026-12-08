import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST() {
  const scrobbles = await prisma.scrobble.deleteMany();
  const trackArtists = await prisma.trackArtist.deleteMany();
  const tracks = await prisma.track.deleteMany();
  const albums = await prisma.album.deleteMany();
  const artists = await prisma.artist.deleteMany();

  return NextResponse.json({
    deleted: {
      scrobbles: scrobbles.count,
      trackArtists: trackArtists.count,
      tracks: tracks.count,
      albums: albums.count,
      artists: artists.count,
    },
  });
}
