import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const playlist = await prisma.playlist.findUnique({ where: { id } });
  if (!playlist) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isOwner = playlist.userId === user.id;
  const collab = await prisma.playlistCollaborator.findUnique({
    where: { playlistId_userId: { playlistId: id, userId: user.id } },
  });
  if (!isOwner && !collab && !playlist.isPublic) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const collaborators = await prisma.playlistCollaborator.findMany({
    where: { playlistId: id },
    include: { user: { select: { id: true, name: true, image: true } } },
    orderBy: { joinedAt: "asc" },
  });

  return NextResponse.json({
    collaborators: collaborators.map((c) => ({
      id: c.id,
      userId: c.userId,
      name: c.user.name,
      image: c.user.image,
      role: c.role,
      joinedAt: c.joinedAt,
    })),
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const playlist = await prisma.playlist.findUnique({ where: { id } });
  if (!playlist || playlist.userId !== user.id) {
    return NextResponse.json({ error: "Only the owner can add collaborators" }, { status: 403 });
  }

  const { userId, role } = (await req.json()) as { userId: string; role?: string };
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });
  if (userId === user.id) return NextResponse.json({ error: "Cannot add yourself" }, { status: 400 });

  const friendship = await prisma.friendship.findFirst({
    where: {
      status: "accepted",
      OR: [
        { senderId: user.id, receiverId: userId },
        { senderId: userId, receiverId: user.id },
      ],
    },
  });
  if (!friendship) {
    return NextResponse.json({ error: "You can only add friends as collaborators" }, { status: 400 });
  }

  const existing = await prisma.playlistCollaborator.findUnique({
    where: { playlistId_userId: { playlistId: id, userId } },
  });
  if (existing) return NextResponse.json({ error: "Already a collaborator" }, { status: 409 });

  const collab = await prisma.playlistCollaborator.create({
    data: { playlistId: id, userId, role: role === "viewer" ? "viewer" : "editor" },
    include: { user: { select: { id: true, name: true, image: true } } },
  });

  return NextResponse.json({
    collaborator: { id: collab.id, userId: collab.userId, name: collab.user.name, image: collab.user.image, role: collab.role, joinedAt: collab.joinedAt },
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const { userId } = (await req.json()) as { userId: string };
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  const playlist = await prisma.playlist.findUnique({ where: { id } });
  if (!playlist) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isOwner = playlist.userId === user.id;
  const isSelf = userId === user.id;
  if (!isOwner && !isSelf) {
    return NextResponse.json({ error: "Only the owner or the collaborator themselves can remove" }, { status: 403 });
  }

  await prisma.playlistCollaborator.deleteMany({
    where: { playlistId: id, userId },
  });

  return NextResponse.json({ ok: true });
}
