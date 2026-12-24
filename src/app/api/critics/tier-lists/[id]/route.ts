import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

const DEFAULT_TIERS = ["S", "A", "B", "C", "D", "F"];

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const tierList = await prisma.tierList.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, image: true } },
      items: { orderBy: { position: "asc" } },
      _count: { select: { plays: true } },
    },
  });

  if (!tierList) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const pool = tierList.items;

  const myPlay = await prisma.tierListPlay.findUnique({
    where: { tierListId_userId: { tierListId: id, userId: user.id } },
    include: { items: { orderBy: { position: "asc" } } },
  });

  const tierNames = Array.isArray(tierList.tiers)
    ? (tierList.tiers as Array<{ name: string }>).map(t => t.name)
    : DEFAULT_TIERS;

  let myTiers: Record<string, Array<{ entityId: string; entityName: string; entityImage: string | null; entityArtist: string | null; tier: string; position: number }>> | null = null;
  if (myPlay) {
    myTiers = {};
    for (const tier of tierNames) myTiers[tier] = [];
    for (const item of myPlay.items) {
      if (!myTiers[item.tier]) myTiers[item.tier] = [];
      myTiers[item.tier].push({
        entityId: item.entityId,
        entityName: item.entityName,
        entityImage: item.entityImage,
        entityArtist: item.entityArtist,
        tier: item.tier,
        position: item.position,
      });
    }
  }

  return NextResponse.json({
    ...tierList,
    pool,
    playCount: tierList._count.plays,
    myPlay: myPlay ? { id: myPlay.id, tiers: myTiers } : null,
  });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await prisma.tierList.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.userId !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const { title, description, items, tiers } = body;

  await prisma.$transaction(async (tx) => {
    await tx.tierList.update({
      where: { id },
      data: {
        ...(title ? { title } : {}),
        ...(description !== undefined ? { description: description || null } : {}),
        ...(tiers !== undefined ? { tiers: Array.isArray(tiers) && tiers.length > 0 ? tiers as Prisma.InputJsonValue : Prisma.JsonNull } : {}),
      },
    });

    if (Array.isArray(items)) {
      await tx.tierListItem.deleteMany({ where: { tierListId: id } });
      if (items.length > 0) {
        await tx.tierListItem.createMany({
          data: items.map((item: { entityId: string; entityName: string; entityImage?: string; entityArtist?: string }, i: number) => ({
            tierListId: id,
            tier: "pool",
            entityId: item.entityId,
            entityName: item.entityName,
            entityImage: item.entityImage || null,
            entityArtist: item.entityArtist || null,
            position: i,
          })),
        });
      }
    }
  });

  const updated = await prisma.tierList.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, image: true } },
      items: { orderBy: [{ tier: "asc" }, { position: "asc" }] },
    },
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
  const existing = await prisma.tierList.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.userId !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await prisma.tierList.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
