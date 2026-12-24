import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const play = await prisma.tierListPlay.findUnique({
    where: { tierListId_userId: { tierListId: id, userId: user.id } },
    include: { items: { orderBy: { position: "asc" } } },
  });

  if (!play) return NextResponse.json({ play: null });

  const tiers: Record<string, typeof play.items> = {};
  for (const item of play.items) {
    if (!tiers[item.tier]) tiers[item.tier] = [];
    tiers[item.tier].push(item);
  }

  return NextResponse.json({ play: { id: play.id, createdAt: play.createdAt, updatedAt: play.updatedAt, tiers } });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();
  const { items } = body as { items: { tier: string; entityId: string; entityName: string; entityImage?: string; entityArtist?: string; position: number }[] };

  if (!items || items.length === 0) {
    return NextResponse.json({ error: "Items required" }, { status: 400 });
  }

  const tierList = await prisma.tierList.findUnique({ where: { id } });
  if (!tierList) return NextResponse.json({ error: "Tier list not found" }, { status: 404 });

  const existing = await prisma.tierListPlay.findUnique({
    where: { tierListId_userId: { tierListId: id, userId: user.id } },
  });

  if (existing) {
    await prisma.tierListPlayItem.deleteMany({ where: { playId: existing.id } });
    await prisma.tierListPlayItem.createMany({
      data: items.map((i, idx) => ({
        playId: existing.id,
        tier: i.tier,
        entityId: i.entityId,
        entityName: i.entityName,
        entityImage: i.entityImage,
        entityArtist: i.entityArtist,
        position: idx,
      })),
    });
    await prisma.tierListPlay.update({ where: { id: existing.id }, data: { updatedAt: new Date() } });
    return NextResponse.json({ play: { id: existing.id } });
  }

  const play = await prisma.tierListPlay.create({
    data: {
      tierListId: id,
      userId: user.id,
      items: {
        create: items.map((i, idx) => ({
          tier: i.tier,
          entityId: i.entityId,
          entityName: i.entityName,
          entityImage: i.entityImage,
          entityArtist: i.entityArtist,
          position: idx,
        })),
      },
    },
  });

  return NextResponse.json({ play: { id: play.id } });
}
