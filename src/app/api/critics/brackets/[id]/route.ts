import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const bracket = await prisma.bracket.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, image: true } },
      matchups: {
        orderBy: [{ round: "asc" }, { position: "asc" }],
        include: {
          votes: { select: { userId: true, entityId: true } },
        },
      },
    },
  });

  if (!bracket) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const matchups = bracket.matchups.map((m) => {
    const entity1Votes = m.votes.filter((v) => v.entityId === m.entity1Id).length;
    const entity2Votes = m.votes.filter((v) => v.entityId === m.entity2Id).length;
    const userVote = m.votes.find((v) => v.userId === user.id);
    return {
      id: m.id,
      round: m.round,
      position: m.position,
      entity1: { id: m.entity1Id, name: m.entity1Name, image: m.entity1Image, votes: entity1Votes },
      entity2: { id: m.entity2Id, name: m.entity2Name, image: m.entity2Image, votes: entity2Votes },
      winnerId: m.winnerId,
      totalVotes: m.votes.length,
      userVote: userVote?.entityId ?? null,
    };
  });

  const rounds: Record<number, typeof matchups> = {};
  for (const m of matchups) {
    if (!rounds[m.round]) rounds[m.round] = [];
    rounds[m.round].push(m);
  }

  return NextResponse.json({
    id: bracket.id,
    title: bracket.title,
    description: bracket.description,
    entityType: bracket.entityType,
    size: bracket.size,
    status: bracket.status,
    isPublic: bracket.isPublic,
    createdAt: bracket.createdAt,
    user: bracket.user,
    rounds,
    totalRounds: Math.log2(bracket.size),
  });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await prisma.bracket.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.userId !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const { title, description } = body;

  const updated = await prisma.bracket.update({
    where: { id },
    data: {
      ...(title ? { title } : {}),
      ...(description !== undefined ? { description: description || null } : {}),
    },
    include: { user: { select: { id: true, name: true, image: true } } },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await prisma.bracket.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.userId !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await prisma.bracket.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
