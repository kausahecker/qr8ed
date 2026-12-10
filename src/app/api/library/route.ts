import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";
import { getYouTubeToken, getUserYouTubePlaylists } from "@/lib/youtube";

async function syncYouTubePlaylists(userId: string) {
  try {
    const token = await getYouTubeToken(userId);
    if (!token) return;

    const ytPlaylists = await getUserYouTubePlaylists(token.accessToken);
    if (!ytPlaylists.length) return;

    await Promise.allSettled(
      ytPlaylists.map((p) =>
        prisma.playlist.upsert({
          where: { userId_youtubeId: { userId, youtubeId: p.id } },
          create: {
            userId,
            youtubeId: p.id,
            source: "youtube",
            name: p.name,
            description: p.description || null,
            image: p.image ?? null,
            tracks: p.trackCount,
            owner: p.owner,
            ownerId: userId,
          },
          update: {
            name: p.name,
            description: p.description || null,
            image: p.image ?? null,
            tracks: p.trackCount,
            owner: p.owner,
          },
        })
      )
    );
  } catch {
    // YouTube sync failed — serve whatever we have
  }
}

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await syncYouTubePlaylists(user.id);

  const [ownPlaylists, collabEntries] = await Promise.all([
    prisma.playlist.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { collaborators: { select: { userId: true } } },
    }),
    prisma.playlistCollaborator.findMany({
      where: { userId: user.id },
      include: {
        playlist: {
          include: { user: { select: { name: true } }, collaborators: { select: { userId: true } } },
        },
      },
      orderBy: { joinedAt: "desc" },
    }),
  ]);

  const playlists = ownPlaylists.map((p) => ({
    id: p.id,
    spotifyId: p.spotifyId,
    youtubeId: p.youtubeId,
    source: p.source,
    name: p.name,
    image: p.image,
    tracks: p.tracks,
    owner: p.owner,
    ownerId: p.ownerId,
    isPublic: p.isPublic,
    isCollaborative: p.collaborators.length > 0,
  }));

  const collabPlaylists = collabEntries.map((c) => ({
    id: c.playlist.id,
    spotifyId: c.playlist.spotifyId,
    youtubeId: c.playlist.youtubeId,
    source: c.playlist.source,
    name: c.playlist.name,
    image: c.playlist.image,
    tracks: c.playlist.tracks,
    owner: c.playlist.user.name ?? c.playlist.owner,
    ownerId: c.playlist.ownerId,
    isPublic: c.playlist.isPublic,
    isCollaborative: true,
    collaboratorRole: c.role,
  }));

  return NextResponse.json({
    userName: user.name ?? "",
    playlists,
    collabPlaylists,
  });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();

  // Create a custom playlist (no spotifyId)
  if (body.name && !body.playlists) {
    const playlist = await prisma.playlist.create({
      data: {
        userId: user.id,
        source: "custom",
        name: body.name,
        ownerId: user.id,
      },
    });
    return NextResponse.json({ playlist: { id: playlist.id, name: playlist.name, source: "custom" } });
  }

  // Batch import playlists (Spotify or YouTube)
  const { playlists } = body as {
    playlists: { spotifyId?: string; youtubeId?: string; name: string; image?: string; tracks: number; owner: string }[];
  };

  if (!playlists?.length) {
    return NextResponse.json({ error: "No playlists provided" }, { status: 400 });
  }

  const results = await Promise.allSettled(
    playlists.map((p) => {
      if (p.youtubeId) {
        return prisma.playlist.upsert({
          where: { userId_youtubeId: { userId: user.id, youtubeId: p.youtubeId } },
          create: {
            userId: user.id,
            youtubeId: p.youtubeId,
            source: "youtube",
            name: p.name,
            image: p.image ?? null,
            tracks: p.tracks,
            owner: p.owner,
            ownerId: user.id,
          },
          update: {
            name: p.name,
            image: p.image ?? null,
            tracks: p.tracks,
            owner: p.owner,
            source: "youtube",
          },
        });
      }
      return prisma.playlist.upsert({
        where: { userId_spotifyId: { userId: user.id, spotifyId: p.spotifyId! } },
        create: {
          userId: user.id,
          spotifyId: p.spotifyId,
          source: "spotify",
          name: p.name,
          image: p.image ?? null,
          tracks: p.tracks,
          owner: p.owner,
          ownerId: user.id,
        },
        update: {
          name: p.name,
          image: p.image ?? null,
          tracks: p.tracks,
          owner: p.owner,
          source: "spotify",
        },
      });
    })
  );

  const added = results.filter((r) => r.status === "fulfilled").length;
  return NextResponse.json({ added });
}

export async function DELETE(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, spotifyId } = (await req.json()) as { id?: string; spotifyId?: string };
  if (!id && !spotifyId) {
    return NextResponse.json({ error: "No playlist ID" }, { status: 400 });
  }

  const playlist = id
    ? await prisma.playlist.findFirst({ where: { userId: user.id, id } })
    : await prisma.playlist.findFirst({ where: { userId: user.id, spotifyId: spotifyId! } });

  if (!playlist) {
    return NextResponse.json({ error: "Playlist not found in your library" }, { status: 404 });
  }

  await prisma.playlistTrack.deleteMany({ where: { playlistId: playlist.id } });
  await prisma.playlist.delete({ where: { id: playlist.id } });

  return NextResponse.json({ ok: true });
}
