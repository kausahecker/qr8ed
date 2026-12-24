import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: playlistId } = await params;

  const sourcePlaylist = await prisma.playlist.findUnique({
    where: { id: playlistId },
    include: { items: { orderBy: { position: "asc" } } },
  });

  if (!sourcePlaylist) {
    return NextResponse.json({ error: "Playlist not found" }, { status: 404 });
  }

  if (sourcePlaylist.userId === user.id) {
    return NextResponse.json({ error: "This is already your playlist" }, { status: 400 });
  }

  const friendship = await prisma.friendship.findFirst({
    where: {
      status: "accepted",
      OR: [
        { senderId: user.id, receiverId: sourcePlaylist.userId },
        { senderId: sourcePlaylist.userId, receiverId: user.id },
      ],
    },
  });

  if (!friendship) {
    return NextResponse.json({ error: "Not friends with the playlist owner" }, { status: 403 });
  }

  const owner = await prisma.user.findUnique({
    where: { id: sourcePlaylist.userId },
    select: { name: true },
  });

  const saved = await prisma.playlist.create({
    data: {
      userId: user.id,
      source: "friend",
      name: sourcePlaylist.name,
      description: sourcePlaylist.description,
      image: sourcePlaylist.image,
      tracks: sourcePlaylist.tracks,
      owner: owner?.name ?? "",
      ownerId: sourcePlaylist.userId,
      items: {
        create: sourcePlaylist.items.map((t) => ({
          trackName: t.trackName,
          artist: t.artist,
          release: t.release,
          image: t.image,
          duration: t.duration,
          spotifyId: t.spotifyId,
          youtubeId: t.youtubeId,
          url: t.url,
          position: t.position,
        })),
      },
    },
  });

  return NextResponse.json({
    playlist: {
      id: saved.id,
      source: saved.source,
      name: saved.name,
      image: saved.image,
      tracks: saved.tracks,
      owner: saved.owner,
    },
  });
}
