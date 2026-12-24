import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

function plural(n: number, word: string) { return `${n} ${word}${n === 1 ? "" : "s"}`; }

type CollectionItem = {
  type: "track" | "artist" | "release" | "snippet" | "user" | "playlist" | "collection";
  id: string;
  name: string;
  subtitle?: string;
  image?: string | null;
  slug?: string;
  extra?: Record<string, unknown>;
};

type Collection = {
  key: string;
  title: string;
  description: string;
  entityTypes: string[];
  items: CollectionItem[];
};

async function getFriendIds(userId: string): Promise<string[]> {
  const friendships = await prisma.friendship.findMany({
    where: { status: "accepted", OR: [{ senderId: userId }, { receiverId: userId }] },
    select: { senderId: true, receiverId: true },
  });
  return friendships.map((f) => (f.senderId === userId ? f.receiverId : f.senderId));
}

async function recentlyPlayedByFriends(userId: string): Promise<Collection | null> {
  const friendIds = await getFriendIds(userId);
  if (friendIds.length === 0) return null;

  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
  const recentScrobbles = await prisma.scrobble.findMany({
    where: { userId: { in: friendIds }, timestamp: { gte: tenMinutesAgo } },
    orderBy: { timestamp: "desc" },
    take: 50,
  });

  if (recentScrobbles.length === 0) {
    const latestScrobbles = await prisma.scrobble.findMany({
      where: { userId: { in: friendIds } },
      orderBy: { timestamp: "desc" },
      take: 50,
    });
    if (latestScrobbles.length === 0) return null;

    const friends = await prisma.user.findMany({
      where: { id: { in: friendIds } },
      select: { id: true, name: true, image: true },
    });
    const friendMap = new Map(friends.map((f) => [f.id, f]));

    const seen = new Set<string>();
    const items: CollectionItem[] = [];
    for (const s of latestScrobbles) {
      const key = `${s.track}|${s.artist}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const friend = friendMap.get(s.userId);
      items.push({
        type: "track",
        id: s.id,
        name: s.track,
        subtitle: s.artist,
        image: s.image,
        extra: { friendName: friend?.name ?? "A friend", friendImage: friend?.image, release: s.release },
      });
      if (items.length >= 15) break;
    }
    if (items.length === 0) return null;
    return {
      key: "recently-played-by-friends",
      title: "Recently Played by Friends",
      description: "Songs your friends just listened to",
      entityTypes: ["track"],
      items,
    };
  }

  const friends = await prisma.user.findMany({
    where: { id: { in: friendIds } },
    select: { id: true, name: true, image: true },
  });
  const friendMap = new Map(friends.map((f) => [f.id, f]));

  const seen = new Set<string>();
  const items: CollectionItem[] = [];
  for (const s of recentScrobbles) {
    const key = `${s.track}|${s.artist}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const friend = friendMap.get(s.userId);
    items.push({
      type: "track",
      id: s.id,
      name: s.track,
      subtitle: s.artist,
      image: s.image,
      extra: { friendName: friend?.name ?? "A friend", friendImage: friend?.image, release: s.release },
    });
    if (items.length >= 15) break;
  }

  if (items.length === 0) return null;
  return {
    key: "recently-played-by-friends",
    title: "Recently Played by Friends",
    description: "Songs your friends just listened to",
    entityTypes: ["track"],
    items,
  };
}

async function topSongsThisWeek(): Promise<Collection | null> {
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const scrobbles = await prisma.scrobble.groupBy({
    by: ["track", "artist"],
    where: { timestamp: { gte: oneWeekAgo } },
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 20,
  });

  if (scrobbles.length === 0) return null;

  const items: CollectionItem[] = [];
  for (const s of scrobbles) {
    const latest = await prisma.scrobble.findFirst({
      where: { track: s.track, artist: s.artist, timestamp: { gte: oneWeekAgo } },
      orderBy: { timestamp: "desc" },
      select: { id: true, image: true, release: true },
    });
    items.push({
      type: "track",
      id: latest?.id ?? `${s.track}-${s.artist}`,
      name: s.track,
      subtitle: s.artist,
      image: latest?.image,
      extra: { plays: s._count.id, release: latest?.release },
    });
  }

  return {
    key: "top-songs-this-week",
    title: "Top Songs This Week",
    description: "Trending tracks across all qr8ed users",
    entityTypes: ["track"],
    items,
  };
}

async function oneHitCheck(userId: string): Promise<Collection | null> {
  const threeMonthsAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const artistCounts = await prisma.scrobble.groupBy({
    by: ["artist"],
    where: { userId, timestamp: { gte: threeMonthsAgo } },
    _count: { id: true },
    having: { id: { _count: { gte: 2 } } },
    orderBy: { _count: { id: "desc" } },
    take: 100,
  });

  const oneHitArtists: { artist: string; track: string; image: string | null; plays: number }[] = [];
  for (const ac of artistCounts) {
    const distinctTracks = await prisma.scrobble.groupBy({
      by: ["track"],
      where: { userId, artist: ac.artist, timestamp: { gte: threeMonthsAgo } },
    });
    if (distinctTracks.length === 1) {
      const latest = await prisma.scrobble.findFirst({
        where: { userId, artist: ac.artist },
        orderBy: { timestamp: "desc" },
        select: { image: true, track: true },
      });
      oneHitArtists.push({
        artist: ac.artist,
        track: latest?.track ?? distinctTracks[0].track,
        image: latest?.image ?? null,
        plays: ac._count.id,
      });
    }
    if (oneHitArtists.length >= 15) break;
  }

  if (oneHitArtists.length === 0) return null;

  return {
    key: "one-hit-check",
    title: "One-Hit Check",
    description: "You've only heard one song from these artists — explore more",
    entityTypes: ["artist"],
    items: oneHitArtists.map((a) => ({
      type: "artist" as const,
      id: a.artist,
      name: a.artist,
      subtitle: `${plural(a.plays, "play")} of "${a.track}"`,
      image: a.image,
    })),
  };
}

async function artistsYourFriendsFollow(userId: string): Promise<Collection | null> {
  const friendIds = await getFriendIds(userId);
  if (friendIds.length === 0) return null;

  const threeMonthsAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

  const myArtists = await prisma.scrobble.groupBy({
    by: ["artist"],
    where: { userId, timestamp: { gte: threeMonthsAgo } },
  });
  const myArtistSet = new Set(myArtists.map((a) => a.artist));

  const friendArtists = await prisma.scrobble.groupBy({
    by: ["artist"],
    where: { userId: { in: friendIds }, timestamp: { gte: threeMonthsAgo } },
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 50,
  });

  const items: CollectionItem[] = [];
  for (const fa of friendArtists) {
    if (myArtistSet.has(fa.artist)) continue;
    const latest = await prisma.scrobble.findFirst({
      where: { artist: fa.artist, userId: { in: friendIds } },
      orderBy: { timestamp: "desc" },
      select: { image: true },
    });
    items.push({
      type: "artist",
      id: fa.artist,
      name: fa.artist,
      subtitle: `${plural(fa._count.id, "play")} by friends`,
      image: latest?.image,
    });
    if (items.length >= 15) break;
  }

  if (items.length === 0) return null;
  return {
    key: "artists-your-friends-follow",
    title: "Artists Your Friends Follow",
    description: "Popular in your friend circle, unexplored by you",
    entityTypes: ["artist"],
    items,
  };
}

async function tasteTwins(userId: string): Promise<Collection | null> {
  const threeMonthsAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

  const myArtists = await prisma.scrobble.groupBy({
    by: ["artist"],
    where: { userId, timestamp: { gte: threeMonthsAgo } },
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 30,
  });

  if (myArtists.length < 3) return null;
  const myTopArtists = myArtists.map((a) => a.artist);

  const otherUsers = await prisma.user.findMany({
    where: { id: { not: userId } },
    select: { id: true, name: true, image: true },
    take: 200,
  });

  const scores: { user: typeof otherUsers[0]; score: number; shared: number }[] = [];
  for (const other of otherUsers) {
    const theirArtists = await prisma.scrobble.groupBy({
      by: ["artist"],
      where: { userId: other.id, artist: { in: myTopArtists }, timestamp: { gte: threeMonthsAgo } },
    });
    if (theirArtists.length >= 3) {
      scores.push({ user: other, score: Math.round((theirArtists.length / myTopArtists.length) * 100), shared: theirArtists.length });
    }
  }

  scores.sort((a, b) => b.score - a.score);
  const top = scores.slice(0, 10);
  if (top.length === 0) return null;

  return {
    key: "taste-twins",
    title: "Taste Twins",
    description: "Users with the highest listening overlap with you",
    entityTypes: ["user"],
    items: top.map((t) => ({
      type: "user" as const,
      id: t.user.id,
      name: t.user.name ?? "Unknown",
      subtitle: `${t.score}% match · ${t.shared} shared artists`,
      image: t.user.image,
    })),
  };
}

async function peopleWhoListenTo(userId: string): Promise<Collection | null> {
  const threeMonthsAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

  const topArtist = await prisma.scrobble.groupBy({
    by: ["artist"],
    where: { userId, timestamp: { gte: threeMonthsAgo } },
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 1,
  });

  if (topArtist.length === 0) return null;
  const artistName = topArtist[0].artist;

  const listeners = await prisma.scrobble.groupBy({
    by: ["userId"],
    where: { artist: artistName, userId: { not: userId }, timestamp: { gte: threeMonthsAgo } },
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 15,
  });

  if (listeners.length === 0) return null;

  const users = await prisma.user.findMany({
    where: { id: { in: listeners.map((l) => l.userId) } },
    select: { id: true, name: true, image: true },
  });
  const userMap = new Map(users.map((u) => [u.id, u]));

  return {
    key: "people-who-listen-to",
    title: `People Who Listen to ${artistName}`,
    description: `Find users who share your love for ${artistName}`,
    entityTypes: ["user"],
    items: listeners.map((l) => {
      const u = userMap.get(l.userId);
      return {
        type: "user" as const,
        id: l.userId,
        name: u?.name ?? "Unknown",
        subtitle: `${plural(l._count.id, "play")}`,
        image: u?.image,
      };
    }),
  };
}

async function topCurators(): Promise<Collection | null> {
  const publicPlaylists = await prisma.playlist.findMany({
    where: { isPublic: true, tracks: { gt: 0 } },
    orderBy: { tracks: "desc" },
    take: 30,
    include: { ownerUser: { select: { id: true, name: true, image: true } }, user: { select: { id: true, name: true, image: true } } },
  });

  if (publicPlaylists.length === 0) return null;

  const userPlaylistCounts = new Map<string, { user: { id: string; name: string | null; image: string | null }; totalTracks: number; playlistCount: number }>();
  for (const p of publicPlaylists) {
    const owner = p.ownerUser ?? p.user;
    const existing = userPlaylistCounts.get(owner.id);
    if (existing) {
      existing.totalTracks += p.tracks;
      existing.playlistCount += 1;
    } else {
      userPlaylistCounts.set(owner.id, { user: owner, totalTracks: p.tracks, playlistCount: 1 });
    }
  }

  const sorted = Array.from(userPlaylistCounts.values()).sort((a, b) => b.totalTracks - a.totalTracks).slice(0, 10);
  if (sorted.length === 0) return null;

  return {
    key: "top-curators",
    title: "Top Curators",
    description: "Users with the most popular playlists",
    entityTypes: ["user"],
    items: sorted.map((s) => ({
      type: "user" as const,
      id: s.user.id,
      name: s.user.name ?? "Unknown",
      subtitle: `${plural(s.playlistCount, "playlist")} · ${plural(s.totalTracks, "track")}`,
      image: s.user.image,
    })),
  };
}

async function collaborationGraph(userId: string): Promise<Collection | null> {
  const threeMonthsAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

  const myTopArtists = await prisma.scrobble.groupBy({
    by: ["artist"],
    where: { userId, timestamp: { gte: threeMonthsAgo } },
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 10,
  });

  if (myTopArtists.length === 0) return null;

  const artistSlugs = await prisma.artist.findMany({
    where: { name: { in: myTopArtists.map((a) => a.artist), mode: "insensitive" } },
    select: { id: true, name: true },
  });

  if (artistSlugs.length === 0) return null;
  const artistIds = artistSlugs.map((a) => a.id);
  const myArtistNames = new Set(myTopArtists.map((a) => a.artist.toLowerCase()));

  const collabs = await prisma.trackArtist.findMany({
    where: { artistId: { in: artistIds }, role: "featured" },
    select: { trackId: true },
    take: 100,
  });

  if (collabs.length === 0) {
    const primaryCollabs = await prisma.trackArtist.findMany({
      where: { trackId: { in: (await prisma.trackArtist.findMany({ where: { artistId: { in: artistIds } }, select: { trackId: true }, take: 100 })).map((t) => t.trackId) }, artistId: { notIn: artistIds } },
      select: { artistId: true },
      take: 50,
    });

    if (primaryCollabs.length === 0) return null;

    const collabArtists = await prisma.artist.findMany({
      where: { id: { in: primaryCollabs.map((c) => c.artistId) } },
      select: { id: true, name: true, slug: true, image: true },
    });

    const filtered = collabArtists.filter((a) => !myArtistNames.has(a.name.toLowerCase()));
    if (filtered.length === 0) return null;

    return {
      key: "collaboration-graph",
      title: "Collaboration Graph",
      description: "Artists who've featured on tracks with artists you love",
      entityTypes: ["artist"],
      items: filtered.slice(0, 15).map((a) => ({
        type: "artist" as const,
        id: a.id,
        name: a.name,
        slug: a.slug,
        image: a.image,
      })),
    };
  }

  const trackIds = collabs.map((c) => c.trackId);
  const otherArtists = await prisma.trackArtist.findMany({
    where: { trackId: { in: trackIds }, artistId: { notIn: artistIds } },
    select: { artistId: true },
  });

  const artistCountMap = new Map<string, number>();
  for (const oa of otherArtists) {
    artistCountMap.set(oa.artistId, (artistCountMap.get(oa.artistId) ?? 0) + 1);
  }

  const sortedIds = Array.from(artistCountMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 15);
  if (sortedIds.length === 0) return null;

  const artists = await prisma.artist.findMany({
    where: { id: { in: sortedIds.map((s) => s[0]) } },
    select: { id: true, name: true, slug: true, image: true },
  });
  const artistMap = new Map(artists.map((a) => [a.id, a]));

  const filtered = sortedIds
    .map((s) => artistMap.get(s[0]))
    .filter((a): a is NonNullable<typeof a> => !!a && !myArtistNames.has(a.name.toLowerCase()));

  if (filtered.length === 0) return null;

  return {
    key: "collaboration-graph",
    title: "Collaboration Graph",
    description: "Artists who've featured on tracks with artists you love",
    entityTypes: ["artist"],
    items: filtered.map((a) => ({
      type: "artist" as const,
      id: a.id,
      name: a.name,
      slug: a.slug,
      image: a.image,
    })),
  };
}

async function friendsOfFriends(userId: string): Promise<Collection | null> {
  const friendIds = await getFriendIds(userId);
  if (friendIds.length === 0) return null;

  const friendsOfFriendsShips = await prisma.friendship.findMany({
    where: {
      status: "accepted",
      OR: [
        { senderId: { in: friendIds }, receiverId: { notIn: [userId, ...friendIds] } },
        { receiverId: { in: friendIds }, senderId: { notIn: [userId, ...friendIds] } },
      ],
    },
  });

  const fofCountMap = new Map<string, number>();
  for (const f of friendsOfFriendsShips) {
    const fofId = friendIds.includes(f.senderId) ? f.receiverId : f.senderId;
    fofCountMap.set(fofId, (fofCountMap.get(fofId) ?? 0) + 1);
  }

  const sorted = Array.from(fofCountMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);
  if (sorted.length === 0) return null;

  const users = await prisma.user.findMany({
    where: { id: { in: sorted.map((s) => s[0]) } },
    select: { id: true, name: true, image: true },
  });
  const userMap = new Map(users.map((u) => [u.id, u]));

  return {
    key: "friends-of-friends",
    title: "Friends of Friends",
    description: "Second-degree connections you might know",
    entityTypes: ["user"],
    items: sorted.map((s) => {
      const u = userMap.get(s[0]);
      return {
        type: "user" as const,
        id: s[0],
        name: u?.name ?? "Unknown",
        subtitle: `${s[1]} mutual friend${s[1] > 1 ? "s" : ""}`,
        image: u?.image,
      };
    }),
  };
}

async function completeTheDiscography(userId: string): Promise<Collection | null> {
  const threeMonthsAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

  const topArtists = await prisma.scrobble.groupBy({
    by: ["artist"],
    where: { userId, timestamp: { gte: threeMonthsAgo } },
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
    take: 10,
  });

  if (topArtists.length === 0) return null;

  const items: CollectionItem[] = [];

  for (const ta of topArtists) {
    const artist = await prisma.artist.findFirst({
      where: { name: { equals: ta.artist, mode: "insensitive" } },
      select: { id: true, name: true },
    });
    if (!artist) continue;

    const allReleases = await prisma.release.findMany({
      where: { artistId: artist.id },
      select: { id: true, name: true, slug: true, image: true, releaseType: true },
    });
    if (allReleases.length <= 1) continue;

    const myTracks = await prisma.scrobble.groupBy({
      by: ["track"],
      where: { userId, artist: ta.artist, timestamp: { gte: threeMonthsAgo } },
    });
    const myTrackNames = new Set(myTracks.map((t) => t.track.toLowerCase()));

    for (const rel of allReleases) {
      const relTracks = await prisma.track.findMany({
        where: { releaseId: rel.id },
        select: { name: true },
      });
      const listened = relTracks.filter((t) => myTrackNames.has(t.name.toLowerCase()));
      if (listened.length === 0 && relTracks.length > 0) {
        items.push({
          type: "release",
          id: rel.id,
          name: rel.name,
          subtitle: `${artist.name} · ${plural(relTracks.length, "track")}`,
          image: rel.image,
          slug: rel.slug,
        });
      }
    }
    if (items.length >= 15) break;
  }

  if (items.length === 0) return null;

  return {
    key: "complete-the-discography",
    title: "Complete the Discography",
    description: "Releases you're missing from artists you love",
    entityTypes: ["release"],
    items: items.slice(0, 15),
  };
}

async function highestRated(): Promise<Collection | null> {
  const ratings = await prisma.rating.groupBy({
    by: ["entityType", "entityId"],
    _avg: { value: true },
    _count: { id: true },
    having: { id: { _count: { gte: 2 } } },
    orderBy: { _avg: { value: "desc" } },
    take: 20,
  });

  if (ratings.length === 0) return null;

  const trackRatings = ratings.filter(r => r.entityType === "track");
  const items: CollectionItem[] = [];

  for (const r of trackRatings) {
    const scrobble = await prisma.scrobble.findFirst({
      where: { track: { contains: r.entityId.split("-")[0] } },
      select: { track: true, artist: true, image: true, release: true },
    });

    const review = await prisma.review.findFirst({
      where: { entityType: r.entityType, entityId: r.entityId },
      select: { title: true },
    });

    if (scrobble || review) {
      items.push({
        type: "track",
        id: r.entityId,
        name: review?.title ?? scrobble?.track ?? r.entityId,
        subtitle: scrobble?.artist ?? `${r._avg.value?.toFixed(1)}★ · ${r._count.id} ratings`,
        image: scrobble?.image,
        extra: { avgRating: r._avg.value, ratingCount: r._count.id, release: scrobble?.release },
      });
    }
    if (items.length >= 15) break;
  }

  if (items.length === 0) return null;

  return {
    key: "highest-rated",
    title: "Highest Rated",
    description: "Top rated tracks across all users",
    entityTypes: ["track"],
    items,
  };
}

async function controversialRatings(): Promise<Collection | null> {
  const ratings = await prisma.rating.groupBy({
    by: ["entityType", "entityId"],
    _avg: { value: true },
    _count: { id: true },
    having: { id: { _count: { gte: 3 } } },
    orderBy: { _count: { id: "desc" } },
    take: 100,
  });

  if (ratings.length === 0) return null;

  const withVariance: { entityType: string; entityId: string; avg: number; count: number; variance: number }[] = [];
  for (const r of ratings) {
    const allRatings = await prisma.rating.findMany({
      where: { entityType: r.entityType, entityId: r.entityId },
      select: { value: true },
    });
    const avg = r._avg?.value ?? 3;
    const variance = allRatings.reduce((sum, v) => sum + Math.pow(v.value - avg, 2), 0) / allRatings.length;
    if (variance > 0.5) {
      withVariance.push({ entityType: r.entityType, entityId: r.entityId, avg, count: r._count?.id ?? 0, variance });
    }
  }

  withVariance.sort((a, b) => b.variance - a.variance);
  const top = withVariance.slice(0, 15);
  if (top.length === 0) return null;

  const items: CollectionItem[] = [];
  for (const r of top) {
    const review = await prisma.review.findFirst({
      where: { entityType: r.entityType, entityId: r.entityId },
      select: { title: true },
    });
    items.push({
      type: "track",
      id: r.entityId,
      name: review?.title ?? r.entityId,
      subtitle: `${r.avg.toFixed(1)}★ avg · ${r.count} ratings · highly divisive`,
    });
  }

  return {
    key: "controversial-ratings",
    title: "Controversial",
    description: "Tracks that divide opinion — wide rating spread",
    entityTypes: ["track"],
    items,
  };
}

async function yourUnderratedGems(userId: string): Promise<Collection | null> {
  const myHighRatings = await prisma.rating.findMany({
    where: { userId, value: { gte: 4 } },
    select: { entityType: true, entityId: true, value: true },
    orderBy: { value: "desc" },
    take: 50,
  });

  if (myHighRatings.length === 0) return null;

  const items: CollectionItem[] = [];
  for (const r of myHighRatings) {
    const otherCount = await prisma.rating.count({
      where: { entityType: r.entityType, entityId: r.entityId, userId: { not: userId } },
    });
    if (otherCount <= 1) {
      const scrobble = await prisma.scrobble.findFirst({
        where: { userId },
        select: { track: true, artist: true, image: true, release: true },
        orderBy: { timestamp: "desc" },
      });
      items.push({
        type: "track",
        id: r.entityId,
        name: scrobble?.track ?? r.entityId,
        subtitle: `You rated ${r.value}★ · only ${otherCount} other rating${otherCount === 1 ? "" : "s"}`,
        image: scrobble?.image,
        extra: { release: scrobble?.release },
      });
    }
    if (items.length >= 15) break;
  }

  if (items.length === 0) return null;

  return {
    key: "your-underrated-gems",
    title: "Your Underrated Gems",
    description: "Things you rated highly that few others have discovered",
    entityTypes: ["track"],
    items,
  };
}

async function popularComparisons(): Promise<Collection | null> {
  const tierLists = await prisma.tierList.findMany({
    where: { isPublic: true },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: {
      user: { select: { id: true, name: true, image: true } },
      _count: { select: { items: true, plays: true, threads: true } },
      items: { take: 4, orderBy: { position: "asc" }, select: { entityImage: true } },
    },
  });

  const brackets = await prisma.bracket.findMany({
    where: { isPublic: true },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: {
      user: { select: { id: true, name: true, image: true } },
      _count: { select: { matchups: true, threads: true } },
    },
  });

  type CompItem = { score: number; item: CollectionItem };
  const all: CompItem[] = [];

  for (const tl of tierLists) {
    const score = (tl._count.plays * 3) + tl._count.threads + tl._count.items;
    all.push({
      score,
      item: {
        type: "collection",
        id: tl.id,
        name: tl.title,
        subtitle: `Tier List by ${tl.user.name ?? "someone"} · ${plural(tl._count.plays, "play")}`,
        image: tl.items[0]?.entityImage,
        extra: {
          format: "tier-list",
          thumbs: tl.items.map(i => i.entityImage).filter(Boolean),
          count: tl._count.items,
        },
      },
    });
  }

  for (const br of brackets) {
    const voteCount = await prisma.bracketVote.count({ where: { matchup: { bracketId: br.id } } });
    const score = (voteCount * 2) + br._count.threads + br.size;
    all.push({
      score,
      item: {
        type: "collection",
        id: br.id,
        name: br.title,
        subtitle: `Bracket by ${br.user.name ?? "someone"} · ${plural(voteCount, "vote")}`,
        extra: {
          format: "bracket",
          count: br.size,
        },
      },
    });
  }

  all.sort((a, b) => b.score - a.score);
  const items = all.slice(0, 15).map(a => a.item);
  if (items.length === 0) return null;

  return {
    key: "popular-comparisons",
    title: "Popular Comparisons",
    description: "Trending tier lists and brackets to play",
    entityTypes: ["collection"],
    items,
  };
}

async function mostDiscussed(): Promise<Collection | null> {
  const reviews = await prisma.review.groupBy({
    by: ["entityType", "entityId"],
    _count: { id: true },
    _avg: { rating: true },
    orderBy: { _count: { id: "desc" } },
    take: 20,
  });

  if (reviews.length === 0) return null;

  const items: CollectionItem[] = [];
  for (const r of reviews) {
    const firstReview = await prisma.review.findFirst({
      where: { entityType: r.entityType, entityId: r.entityId },
      orderBy: { createdAt: "desc" },
      select: { title: true },
    });

    const scrobble = r.entityType === "track" ? await prisma.scrobble.findFirst({
      where: { track: { contains: r.entityId.split("-")[0] } },
      select: { track: true, artist: true, image: true, release: true },
    }) : null;

    items.push({
      type: (r.entityType === "track" ? "track" : r.entityType === "artist" ? "artist" : "release") as CollectionItem["type"],
      id: r.entityId,
      name: scrobble?.track ?? firstReview?.title ?? r.entityId,
      subtitle: `${plural(r._count.id, "review")} · ${(r._avg.rating ?? 0).toFixed(1)}★ avg`,
      image: scrobble?.image,
      extra: { release: scrobble?.release },
    });
    if (items.length >= 15) break;
  }

  if (items.length === 0) return null;

  return {
    key: "most-discussed",
    title: "Most Discussed",
    description: "Entities with the most reviews and opinions",
    entityTypes: ["track", "artist", "release"],
    items,
  };
}

const ALL_COLLECTORS = [
  { key: "recently-played-by-friends", title: "Recently Played by Friends", description: "Songs your friends just listened to", fn: recentlyPlayedByFriends, needsUser: true },
  { key: "top-songs-this-week", title: "Top Songs This Week", description: "Trending tracks across all qr8ed users", fn: topSongsThisWeek, needsUser: false },
  { key: "one-hit-check", title: "One-Hit Check", description: "You've only heard one song from these artists", fn: oneHitCheck, needsUser: true },
  { key: "artists-your-friends-follow", title: "Artists Your Friends Follow", description: "Popular in your friend circle, unexplored by you", fn: artistsYourFriendsFollow, needsUser: true },
  { key: "collaboration-graph", title: "Collaboration Graph", description: "Artists who've featured on tracks with artists you love", fn: collaborationGraph, needsUser: true },
  { key: "taste-twins", title: "Taste Twins", description: "Users with the highest listening overlap with you", fn: tasteTwins, needsUser: true },
  { key: "people-who-listen-to", title: "People Who Listen To...", description: "Find users who share your favorite artist", fn: peopleWhoListenTo, needsUser: true },
  { key: "friends-of-friends", title: "Friends of Friends", description: "Second-degree connections you might know", fn: friendsOfFriends, needsUser: true },
  { key: "complete-the-discography", title: "Complete the Discography", description: "Releases you're missing from artists you love", fn: completeTheDiscography, needsUser: true },
  { key: "top-curators", title: "Top Curators", description: "Users with the most popular playlists", fn: topCurators, needsUser: false },
  { key: "highest-rated", title: "Highest Rated", description: "Top rated tracks across all users", fn: highestRated, needsUser: false },
  { key: "controversial-ratings", title: "Controversial", description: "Tracks that divide opinion", fn: controversialRatings, needsUser: false },
  { key: "your-underrated-gems", title: "Your Underrated Gems", description: "Things you rated highly that few others have discovered", fn: yourUnderratedGems, needsUser: true },
  { key: "popular-comparisons", title: "Popular Comparisons", description: "Trending tier lists and brackets to play", fn: popularComparisons, needsUser: false },
  { key: "most-discussed", title: "Most Discussed", description: "Entities with the most reviews and opinions", fn: mostDiscussed, needsUser: false },
] as const;

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results = await Promise.allSettled(
    ALL_COLLECTORS.map(async (c) => {
      const result = c.needsUser
        ? await (c.fn as (userId: string) => Promise<Collection | null>)(user.id)
        : await (c.fn as () => Promise<Collection | null>)();
      return result;
    })
  );

  const collections = ALL_COLLECTORS.map((c, i) => {
    const r = results[i];
    const data = r.status === "fulfilled" ? r.value : null;
    return {
      key: c.key,
      title: data?.title ?? c.title,
      description: data?.description ?? c.description,
      entityTypes: data?.entityTypes ?? [],
      items: data?.items ?? [],
      empty: !data || data.items.length === 0,
    };
  });

  return NextResponse.json({ collections });
}
