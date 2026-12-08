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

  if (source.spotifyId) {
    const existing = await prisma.playlist.findUnique({
      where: { userId_spotifyId: { userId: user.id, spotifyId: source.spotifyId } },
    });
    if (existing) {
      return NextResponse.json({ error: "Already in your library", existing: true }, { status: 409 });
    }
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
        album: t.album,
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
    select: { spotifyId: true },
  });

  if (!source?.spotifyId) {
    return NextResponse.json({ error: "Playlist not found" }, { status: 404 });
  }

  const mine = await prisma.playlist.findUnique({
    where: { userId_spotifyId: { userId: user.id, spotifyId: source.spotifyId } },
  });

  if (!mine) {
    return NextResponse.json({ error: "Not in your library" }, { status: 404 });
  }

  await prisma.playlist.delete({ where: { id: mine.id } });

  return NextResponse.json({ removed: true });
}
