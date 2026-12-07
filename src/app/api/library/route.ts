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
    playlists: { spotifyId: string; name: string; image?: string; tracks: number; owner: string }[];
  };

  if (!playlists?.length) {
    return NextResponse.json({ error: "No playlists provided" }, { status: 400 });
  }

  const results = await Promise.allSettled(
    playlists.map((p) =>
      prisma.playlist.upsert({
        where: { userId_spotifyId: { userId: user.id, spotifyId: p.spotifyId } },
        create: {
          userId: user.id,
          spotifyId: p.spotifyId,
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
      })
    )
  );

  const added = results.filter((r) => r.status === "fulfilled").length;
  return NextResponse.json({ added });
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
