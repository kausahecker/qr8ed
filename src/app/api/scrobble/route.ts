import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";
import { searchPublic } from "@/lib/spotify-public";

async function fetchAlbumArt(track: string, artist: string): Promise<string | null> {
  try {
    const cleanTrack = track.replace(/\s*\(.*?\)\s*/g, "").trim();
    const query = `${cleanTrack} ${artist}`;
    const result = await searchPublic(query, "track");
    const item = result?.tracks?.items?.[0];
    const images = item?.album?.images;
    if (!images?.length) return null;
    return images[images.length > 1 ? 1 : 0]?.url ?? null;
  } catch (e) {
    console.error("fetchAlbumArt error:", e);
    return null;
  }
}

export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body?.track || !body?.artist) {
    return NextResponse.json(
      { error: "track and artist are required" },
      { status: 400 }
    );
  }

  const timestamp = body.timestamp ? new Date(body.timestamp) : new Date();

  const thirtySecondsAgo = new Date(timestamp.getTime() - 30_000);
  const duplicate = await prisma.scrobble.findFirst({
    where: {
      userId: user.id,
      track: body.track,
      artist: body.artist,
      timestamp: { gte: thirtySecondsAgo },
    },
  });

  if (duplicate) {
    return NextResponse.json({ status: "duplicate_skipped" }, { status: 200 });
  }

  const image = await fetchAlbumArt(body.track, body.artist);

  const scrobble = await prisma.scrobble.create({
    data: {
      userId: user.id,
      track: body.track,
      artist: body.artist,
      album: body.album ?? null,
      image,
      timestamp,
      source: body.source ?? "scrobbler",
      device: body.device ?? null,
      app: body.app ?? null,
    },
  });

  return NextResponse.json({ id: scrobble.id }, { status: 201 });
}
