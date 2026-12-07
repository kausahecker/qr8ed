import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const me = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!me) return NextResponse.json({ activity: [] });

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

  // Get latest scrobble for each friend
  const activity = await Promise.all(
    friends.map(async (friend) => {
      const latestScrobble = await prisma.scrobble.findFirst({
        where: { userId: friend.id },
        orderBy: { timestamp: "desc" },
      });

      if (latestScrobble) {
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
                  album: latestScrobble.album,
                },
              }
            : {
                lastPlayed: {
                  name: latestScrobble.track,
                  artist: latestScrobble.artist,
                },
              }),
        };
      }

      // Fallback: try Spotify if the friend has a linked account
      return getSpotifyActivity(friend);
    })
  );

  return NextResponse.json({
    activity: activity.filter(Boolean),
  });
}

async function getSpotifyActivity(friend: { id: string; name: string | null; image: string | null }) {
  try {
    const account = await prisma.spotifyAccount.findUnique({
      where: { userId: friend.id },
    });
    if (!account) return { user: friend, playing: false };

    let accessToken = account.accessToken;

    if (account.expiresAt <= new Date()) {
      const refreshRes = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${Buffer.from(
            `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
          ).toString("base64")}`,
        },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: account.refreshToken,
        }),
        cache: "no-store",
      });
      if (!refreshRes.ok) return null;
      const data = (await refreshRes.json()) as {
        access_token: string;
        expires_in: number;
        refresh_token?: string;
      };
      accessToken = data.access_token;
      await prisma.spotifyAccount
        .update({
          where: { id: account.id },
          data: {
            accessToken: data.access_token,
            expiresAt: new Date(Date.now() + data.expires_in * 1000),
            ...(data.refresh_token && { refreshToken: data.refresh_token }),
          },
        })
        .catch(() => {});
    }

    const res = await fetch(
      "https://api.spotify.com/v1/me/player/currently-playing",
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    if (res.status === 204 || !res.ok) {
      const recentRes = await fetch(
        "https://api.spotify.com/v1/me/player/recently-played?limit=1",
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: "no-store",
        }
      );
      if (!recentRes.ok) return { user: friend, playing: false };
      const recentData = await recentRes.json();
      const track = recentData.items?.[0]?.track;
      if (!track) return { user: friend, playing: false };
      return {
        user: friend,
        playing: false,
        lastPlayed: {
          name: track.name,
          artist: track.artists
            ?.map((a: { name: string }) => a.name)
            .join(", "),
          image: track.album?.images?.[0]?.url,
          url: track.external_urls?.spotify,
        },
      };
    }

    const data = await res.json();
    if (!data.item) return { user: friend, playing: false };

    return {
      user: friend,
      playing: data.is_playing,
      track: {
        name: data.item.name,
        artist: data.item.artists
          ?.map((a: { name: string }) => a.name)
          .join(", "),
        album: data.item.album?.name,
        image: data.item.album?.images?.[0]?.url,
        url: data.item.external_urls?.spotify,
      },
    };
  } catch {
    return null;
  }
}
