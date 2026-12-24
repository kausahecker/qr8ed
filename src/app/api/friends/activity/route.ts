import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET() {
  const me = await getAuthUser();
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const friendships = await prisma.friendship.findMany({
    where: {
      status: "accepted",
      OR: [{ senderId: me.id }, { receiverId: me.id }],
    },
  });

  const friendIds = friendships.map((f) =>
    f.senderId === me.id ? f.receiverId : f.senderId
  );

  if (friendIds.length === 0) return NextResponse.json({ activity: [] });

  const friends = await prisma.user.findMany({
    where: { id: { in: friendIds } },
    select: { id: true, name: true, image: true },
  });

  const activity = await Promise.all(
    friends.map(async (friend) => {
      const latestScrobble = await prisma.scrobble.findFirst({
        where: { userId: friend.id },
        orderBy: { timestamp: "desc" },
      });

      if (!latestScrobble) {
        return { user: friend, playing: false };
      }

      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      const isRecent = latestScrobble.timestamp > fiveMinutesAgo;

      return {
        user: friend,
        playing: isRecent,
        ...(isRecent
          ? {
              track: {
                name: latestScrobble.track,
                artist: latestScrobble.artist,
                release: latestScrobble.release,
                image: latestScrobble.image,
                app: latestScrobble.app,
                device: latestScrobble.device,
              },
            }
          : {
              lastPlayed: {
                name: latestScrobble.track,
                artist: latestScrobble.artist,
                release: latestScrobble.release,
                image: latestScrobble.image,
              },
            }),
      };
    })
  );

  return NextResponse.json({
    activity: activity.filter(Boolean),
  });
}
