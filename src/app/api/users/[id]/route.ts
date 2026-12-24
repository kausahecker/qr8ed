import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: targetUserId } = await params;
  const isMe = targetUserId === user.id;

  const targetUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, name: true, image: true, createdAt: true },
  });

  if (!targetUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  let friendshipStatus: "self" | "friends" | "pending_sent" | "pending_received" | "none" = "none";

  if (isMe) {
    friendshipStatus = "self";
  } else {
    const friendship = await prisma.friendship.findFirst({
      where: {
        OR: [
          { senderId: user.id, receiverId: targetUserId },
          { senderId: targetUserId, receiverId: user.id },
        ],
      },
    });

    if (friendship) {
      if (friendship.status === "accepted") {
        friendshipStatus = "friends";
      } else if (friendship.senderId === user.id) {
        friendshipStatus = "pending_sent";
      } else {
        friendshipStatus = "pending_received";
      }
    }
  }

  const raw = await prisma.playlist.findMany({
    where: { userId: targetUserId, source: "custom", ...(isMe ? {} : { isPublic: true }) },
    orderBy: { createdAt: "desc" },
  });
  const playlists = raw.map((p) => ({
    id: p.id,
    spotifyId: p.spotifyId,
    youtubeId: p.youtubeId,
    source: p.source,
    name: p.name,
    image: p.image,
    tracks: p.tracks,
    owner: p.owner,
  }));

  const friendCount = await prisma.friendship.count({
    where: {
      status: "accepted",
      OR: [{ senderId: targetUserId }, { receiverId: targetUserId }],
    },
  });

  let activity: { playing: boolean; track?: { name: string; artist: string; release: string | null; image: string | null }; lastPlayed?: { name: string; artist: string; release: string | null; image: string | null } } | null = null;

  const latestScrobble = await prisma.scrobble.findFirst({
    where: { userId: targetUserId },
    orderBy: { timestamp: "desc" },
  });

  if (latestScrobble) {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    const isRecent = latestScrobble.timestamp > fiveMinutesAgo;
    activity = {
      playing: isRecent,
      ...(isRecent
        ? { track: { name: latestScrobble.track, artist: latestScrobble.artist, release: latestScrobble.release, image: latestScrobble.image } }
        : { lastPlayed: { name: latestScrobble.track, artist: latestScrobble.artist, release: latestScrobble.release, image: latestScrobble.image } }),
    };
  }

  return NextResponse.json({
    user: {
      id: targetUser.id,
      name: targetUser.name,
      image: targetUser.image,
      createdAt: targetUser.createdAt,
    },
    friendshipStatus,
    friendCount,
    activity,
    playlists,
  });
}
