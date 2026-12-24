import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

  const recentScrobbles = await prisma.scrobble.findMany({
    where: { userId: user.id },
    orderBy: { timestamp: "desc" },
    take: 30,
  });

  const nowPlaying = recentScrobbles.filter(
    (s) => s.timestamp > fiveMinutesAgo
  );

  const deduped = new Map<string, typeof recentScrobbles[number]>();
  for (const s of nowPlaying) {
    const key = `${s.track}|${s.artist}`;
    if (!deduped.has(key)) {
      deduped.set(key, s);
    }
  }

  const playing = Array.from(deduped.values()).map((s) => ({
    track: s.track,
    artist: s.artist,
    release: s.release,
    image: s.image,
    device: s.device,
    app: s.app,
    source: s.source,
    clientId: s.clientId,
    timestamp: s.timestamp,
  }));

  const history = recentScrobbles.map((s) => ({
    id: s.id,
    track: s.track,
    artist: s.artist,
    release: s.release,
    image: s.image,
    device: s.device,
    app: s.app,
    source: s.source,
    clientId: s.clientId,
    timestamp: s.timestamp,
  }));

  return NextResponse.json({ playing, history });
}
