import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const playlist = await prisma.playlist.findUnique({ where: { id } });
  if (!playlist) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isOwner = playlist.userId === user.id;
  if (!isOwner) {
    const collab = await prisma.playlistCollaborator.findUnique({
      where: { playlistId_userId: { playlistId: id, userId: user.id } },
    });
    if (!collab || collab.role !== "editor") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  }

  const { tracks } = (await req.json()) as {
    tracks: {
      trackName: string;
      artist: string;
      release?: string;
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
          release: t.release ?? null,
          image: t.image ?? null,
          duration: t.duration ?? 0,
          spotifyId: t.spotifyId ?? null,
          url: t.url ?? null,
          position: pos++,
          addedBy: user.id,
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
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const playlist = await prisma.playlist.findUnique({ where: { id } });
  if (!playlist) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isOwnerDel = playlist.userId === user.id;
  if (!isOwnerDel) {
    const collab = await prisma.playlistCollaborator.findUnique({
      where: { playlistId_userId: { playlistId: id, userId: user.id } },
    });
    if (!collab || collab.role !== "editor") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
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
