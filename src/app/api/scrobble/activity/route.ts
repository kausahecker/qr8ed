import { NextResponse } from "next/server";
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

  // Backfill missing images (limit to 5 per request to avoid slow responses)
  const needsImage = recentScrobbles.filter((s) => !s.image).slice(0, 5);
  if (needsImage.length > 0) {
    await Promise.all(
      needsImage.map(async (s) => {
        const image = await fetchAlbumArt(s.track, s.artist);
        if (image) {
          await prisma.scrobble.update({
            where: { id: s.id },
            data: { image },
          });
          s.image = image;
        }
      })
    );
  }

  const nowPlaying = recentScrobbles.filter(
    (s) => s.timestamp > fiveMinutesAgo
  );

  const deviceMap = new Map<string, typeof recentScrobbles[number]>();
  for (const s of nowPlaying) {
    const key = s.app ?? s.source;
    if (!deviceMap.has(key)) {
      deviceMap.set(key, s);
    }
  }

  const playing = Array.from(deviceMap.values()).map((s) => ({
    track: s.track,
    artist: s.artist,
    album: s.album,
    image: s.image,
    device: s.device,
    app: s.app,
    source: s.source,
    timestamp: s.timestamp,
  }));

  const history = recentScrobbles.map((s) => ({
    id: s.id,
    track: s.track,
    artist: s.artist,
    album: s.album,
    image: s.image,
    device: s.device,
    app: s.app,
    source: s.source,
    timestamp: s.timestamp,
  }));

  return NextResponse.json({ playing, history });
}
