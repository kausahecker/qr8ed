import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

async function fetchAlbumArt(track: string, artist: string): Promise<string | null> {
  try {
    const cleanTrack = track.replace(/\s*\(.*?\)\s*/g, "").trim();
    const query = `${cleanTrack} ${artist}`;
    const params = new URLSearchParams({ term: query, media: "music", entity: "song", limit: "1" });
    const res = await fetch(`https://itunes.apple.com/search?${params}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { results: { artworkUrl100?: string }[] };
    const art = data.results?.[0]?.artworkUrl100;
    if (!art) return null;
    return art.replace("100x100", "300x300");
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

  const existing = await prisma.scrobble.findFirst({
    where: { userId: user.id, track: body.track, artist: body.artist, image: { not: null } },
    select: { image: true },
    orderBy: { timestamp: "desc" },
  });
  const image = existing?.image ?? await fetchAlbumArt(body.track, body.artist);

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
