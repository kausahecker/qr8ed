import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const { id } = await params;
  const playlist = await prisma.playlist.findUnique({ where: { id } });
  if (!playlist || playlist.userId !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { tracks } = (await req.json()) as {
    tracks: {
      trackName: string;
      artist: string;
      album?: string;
      image?: string;
      duration?: number;
      spotifyId?: string;
      url?: string;
    }[];
  };

  if (!tracks?.length) {
    return NextResponse.json({ error: "No tracks" }, { status: 400 });
  }

  const maxPos = await prisma.playlistTrack.findFirst({
    where: { playlistId: id },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  let pos = (maxPos?.position ?? -1) + 1;

  const created = await Promise.all(
    tracks.map((t) =>
      prisma.playlistTrack.create({
        data: {
          playlistId: id,
          trackName: t.trackName,
          artist: t.artist,
          album: t.album ?? null,
          image: t.image ?? null,
          duration: t.duration ?? 0,
          spotifyId: t.spotifyId ?? null,
          url: t.url ?? null,
          position: pos++,
        },
      })
    )
  );

  await prisma.playlist.update({
    where: { id },
    data: { tracks: { increment: created.length } },
  });

  return NextResponse.json({ added: created.length });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const { id } = await params;
  const playlist = await prisma.playlist.findUnique({ where: { id } });
  if (!playlist || playlist.userId !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { trackId } = (await req.json()) as { trackId: string };
  if (!trackId) {
    return NextResponse.json({ error: "No track ID" }, { status: 400 });
  }

  await prisma.playlistTrack.delete({ where: { id: trackId } });
  await prisma.playlist.update({
    where: { id },
    data: { tracks: { decrement: 1 } },
  });

  return NextResponse.json({ ok: true });
}
