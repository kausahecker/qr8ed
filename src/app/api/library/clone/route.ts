import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function POST(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { playlistId } = (await req.json()) as { playlistId: string };
  if (!playlistId) {
    return NextResponse.json({ error: "No playlist ID" }, { status: 400 });
  }

  const source = await prisma.playlist.findUnique({
    where: { id: playlistId },
    include: { items: { orderBy: { position: "asc" } } },
  });

  if (!source) {
    return NextResponse.json({ error: "Playlist not found" }, { status: 404 });
  }

  let existing = source.spotifyId
    ? await prisma.playlist.findUnique({
        where: { userId_spotifyId: { userId: user.id, spotifyId: source.spotifyId } },
      })
    : null;
  if (!existing) {
    existing = await prisma.playlist.findFirst({
      where: { userId: user.id, name: source.name, image: source.image },
    });
  }
  if (existing) {
    return NextResponse.json({ error: "Already in your library", existing: true }, { status: 409 });
  }

  const cloned = await prisma.playlist.create({
    data: {
      userId: user.id,
      spotifyId: source.spotifyId,
      source: source.source,
      name: source.name,
      description: source.description,
      image: source.image,
      tracks: source.tracks,
      owner: source.owner,
    },
  });

  if (source.items.length > 0) {
    await prisma.playlistTrack.createMany({
      data: source.items.map((t, i) => ({
        playlistId: cloned.id,
        trackName: t.trackName,
        artist: t.artist,
        release: t.release,
        image: t.image,
        duration: t.duration,
        spotifyId: t.spotifyId,
        url: t.url,
        position: i,
      })),
    });
  }

  return NextResponse.json({
    playlist: { id: cloned.id, name: cloned.name },
  });
}

export async function DELETE(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { playlistId } = (await req.json()) as { playlistId: string };
  if (!playlistId) {
    return NextResponse.json({ error: "No playlist ID" }, { status: 400 });
  }

  const source = await prisma.playlist.findUnique({
    where: { id: playlistId },
    select: { spotifyId: true, name: true, image: true },
  });

  if (!source) {
    return NextResponse.json({ error: "Playlist not found" }, { status: 404 });
  }

  let mine = source.spotifyId
    ? await prisma.playlist.findUnique({
        where: { userId_spotifyId: { userId: user.id, spotifyId: source.spotifyId } },
      })
    : null;

  if (!mine) {
    mine = await prisma.playlist.findFirst({
      where: { userId: user.id, name: source.name, image: source.image },
    });
  }

  if (!mine) {
    return NextResponse.json({ error: "Not in your library" }, { status: 404 });
  }

  await prisma.playlistTrack.deleteMany({ where: { playlistId: mine.id } });
  await prisma.playlist.delete({ where: { id: mine.id } });

  return NextResponse.json({ removed: true });
}
