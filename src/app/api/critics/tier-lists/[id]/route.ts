import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

const VALID_TIERS = ["S", "A", "B", "C", "D", "F"];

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
      items: { orderBy: [{ tier: "asc" }, { position: "asc" }] },
    },
  });

  if (!tierList) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const grouped: Record<string, typeof tierList.items> = {};
  for (const tier of VALID_TIERS) grouped[tier] = [];
  for (const item of tierList.items) {
    if (!grouped[item.tier]) grouped[item.tier] = [];
    grouped[item.tier].push(item);
  }

  return NextResponse.json({ ...tierList, tiers: grouped });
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
  const { title, description, items } = body;

  await prisma.$transaction(async (tx) => {
    await tx.tierList.update({
      where: { id },
      data: {
        ...(title ? { title } : {}),
        ...(description !== undefined ? { description: description || null } : {}),
      },
    });

    if (Array.isArray(items)) {
      await tx.tierListItem.deleteMany({ where: { tierListId: id } });
      if (items.length > 0) {
        await tx.tierListItem.createMany({
          data: items.map((item: { tier: string; entityId: string; entityName: string; entityImage?: string; entityArtist?: string; position?: number }, i: number) => ({
            tierListId: id,
            tier: item.tier,
            entityId: item.entityId,
            entityName: item.entityName,
            entityImage: item.entityImage || null,
            entityArtist: item.entityArtist || null,
            position: item.position ?? i,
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
