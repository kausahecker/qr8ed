import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(request: NextRequest) {
  const target = request.nextUrl.searchParams.get("target");

  if (target === "youtube") {
    const result = await prisma.track.updateMany({
      where: { youtubeVideoId: { not: null } },
      data: { youtubeVideoId: null },
    });
    return NextResponse.json({ cleared: result.count });
  }
  const scrobbles = await prisma.scrobble.deleteMany();
  const trackArtists = await prisma.trackArtist.deleteMany();
  const tracks = await prisma.track.deleteMany();
  const releases = await prisma.release.deleteMany();
  const artists = await prisma.artist.deleteMany();

  return NextResponse.json({
    deleted: {
      scrobbles: scrobbles.count,
      trackArtists: trackArtists.count,
      tracks: tracks.count,
      releases: releases.count,
      artists: artists.count,
    },
  });
}
