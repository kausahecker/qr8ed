import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";
import { fetchItunesArt } from "@/lib/spotify-public";
import { searchDeezer, isLikelyNonMusic, validateMusicContent, normalizeArtistName } from "@/lib/music-services";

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

  if (isLikelyNonMusic(body.track, body.artist)) {
    return NextResponse.json({ status: "rejected", reason: "non_music_content" }, { status: 200 });
  }

  const isBrowserSource = body.source === "device-connector" || body.source === "youtube";
  if (isBrowserSource) {
    const validation = await validateMusicContent(body.track, body.artist);
    if (!validation.isMusic) {
      return NextResponse.json({ status: "rejected", reason: validation.reason }, { status: 200 });
    }
  }

  const existing = await prisma.scrobble.findFirst({
    where: { userId: user.id, track: body.track, artist: body.artist, image: { not: null } },
    select: { image: true },
    orderBy: { timestamp: "desc" },
  });
  let image = existing?.image ?? await fetchItunesArt(body.track, body.artist);
  if (!image) {
    const deezer = await searchDeezer(body.track, body.artist);
    if (deezer.albumCover) image = deezer.albumCover;
  }

  const scrobble = await prisma.scrobble.create({
    data: {
      userId: user.id,
      track: normalizeArtistName(body.track),
      artist: normalizeArtistName(body.artist),
      album: body.album ?? null,
      image,
      timestamp,
      source: body.source ?? "scrobbler",
      device: body.device ?? null,
      app: body.app ?? null,
      clientId: body.clientId ?? null,
    },
  });

  // Increment scrobble count on matching BT device
  if (body.device) {
    prisma.bluetoothDevice.updateMany({
      where: {
        userId: user.id,
        name: { contains: body.device, mode: "insensitive" },
        isAllowed: true,
      },
      data: { scrobbleCount: { increment: 1 }, lastSeen: new Date() },
    }).catch(() => {});
  }

  return NextResponse.json({ id: scrobble.id }, { status: 201 });
}
