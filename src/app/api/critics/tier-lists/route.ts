import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

const VALID_TYPES = ["track", "artist", "release", "playlist"];

export async function GET(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const userId = sp.get("userId");
  const entityType = sp.get("entityType");
  const cursor = sp.get("cursor");
  const limit = Math.min(parseInt(sp.get("limit") ?? "20", 10) || 20, 50);

  const where: Record<string, unknown> = {};
  if (userId) where.userId = userId;
  if (entityType && VALID_TYPES.includes(entityType)) where.entityType = entityType;

  const tierLists = await prisma.tierList.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      user: { select: { id: true, name: true, image: true } },
      _count: { select: { items: true } },
      items: { take: 4, orderBy: { position: "asc" }, select: { entityImage: true } },
    },
  });

  const hasMore = tierLists.length > limit;
  const results = hasMore ? tierLists.slice(0, limit) : tierLists;

  return NextResponse.json({
    tierLists: results.map((tl) => ({
      id: tl.id,
      title: tl.title,
      description: tl.description,
      entityType: tl.entityType,
      isPublic: tl.isPublic,
      createdAt: tl.createdAt,
      user: tl.user,
      itemCount: tl._count.items,
      previewImages: tl.items.map((i) => i.entityImage).filter(Boolean),
    })),
    nextCursor: hasMore ? results[results.length - 1].id : null,
  });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { title, description, entityType, items } = body;

  if (!title || typeof title !== "string") {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }
  if (!entityType || !VALID_TYPES.includes(entityType)) {
    return NextResponse.json({ error: "Invalid entityType" }, { status: 400 });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "Items are required" }, { status: 400 });
  }

  const VALID_TIERS = ["S", "A", "B", "C", "D", "F"];
  for (const item of items) {
    if (!item.tier || !VALID_TIERS.includes(item.tier)) {
      return NextResponse.json({ error: `Invalid tier: ${item.tier}` }, { status: 400 });
    }
    if (!item.entityId || !item.entityName) {
      return NextResponse.json({ error: "Each item needs entityId and entityName" }, { status: 400 });
    }
  }

  const tierList = await prisma.tierList.create({
    data: {
      userId: user.id,
      title,
      description: description || null,
      entityType,
      items: {
        create: items.map((item: { tier: string; entityId: string; entityName: string; entityImage?: string; entityArtist?: string; position?: number }, i: number) => ({
          tier: item.tier,
          entityId: item.entityId,
          entityName: item.entityName,
          entityImage: item.entityImage || null,
          entityArtist: item.entityArtist || null,
          position: item.position ?? i,
        })),
      },
    },
    include: {
      user: { select: { id: true, name: true, image: true } },
      items: { orderBy: { position: "asc" } },
    },
  });

  return NextResponse.json(tierList, { status: 201 });
}
