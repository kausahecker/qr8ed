import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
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

  const playlists = await prisma.playlist.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    playlists: playlists.map((p) => ({
      id: p.spotifyId,
      name: p.name,
      image: p.image,
      tracks: p.tracks,
      owner: p.owner,
    })),
  });
}

export async function POST(req: NextRequest) {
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

  const { playlists } = (await req.json()) as {
    playlists: { spotifyId?: string; name: string; image?: string; tracks: number; owner: string }[];
  };

  if (!playlists?.length) {
    return NextResponse.json({ error: "No playlists provided" }, { status: 400 });
  }

  const created: { id: string; spotifyId: string; name: string }[] = [];

  for (const p of playlists) {
    const spotifyId = p.spotifyId || `local_${crypto.randomUUID().replace(/-/g, "").slice(0, 22)}`;
    try {
      const row = await prisma.playlist.upsert({
        where: { userId_spotifyId: { userId: user.id, spotifyId } },
        create: {
          userId: user.id,
          spotifyId,
          name: p.name,
          image: p.image ?? null,
          tracks: p.tracks,
          owner: p.owner,
        },
        update: {
          name: p.name,
          image: p.image ?? null,
          tracks: p.tracks,
          owner: p.owner,
        },
      });
      created.push({ id: row.id, spotifyId: row.spotifyId, name: row.name });
    } catch {}
  }

  return NextResponse.json({ added: created.length, playlists: created });
}

export async function DELETE(req: NextRequest) {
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

  const { spotifyId } = (await req.json()) as { spotifyId: string };
  if (!spotifyId) {
    return NextResponse.json({ error: "No playlist ID" }, { status: 400 });
  }

  await prisma.playlist.deleteMany({
    where: { userId: user.id, spotifyId },
  });

  return NextResponse.json({ ok: true });
}
