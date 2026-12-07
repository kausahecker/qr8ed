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
      id: p.id,
      spotifyId: p.spotifyId,
      source: p.source,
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

  const body = await req.json();

  // Create a custom playlist (no spotifyId)
  if (body.name && !body.playlists) {
    const playlist = await prisma.playlist.create({
      data: {
        userId: user.id,
        source: "custom",
        name: body.name,
      },
    });
    return NextResponse.json({ playlist: { id: playlist.id, name: playlist.name, source: "custom" } });
  }

  // Batch import Spotify playlists
  const { playlists } = body as {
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
          source: "spotify",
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

  const { id } = (await req.json()) as { id: string };
  if (!id) {
    return NextResponse.json({ error: "No playlist ID" }, { status: 400 });
  }

  await prisma.playlist.deleteMany({
    where: { userId: user.id, id },
  });

  return NextResponse.json({ ok: true });
}
