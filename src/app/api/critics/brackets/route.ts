import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

const VALID_TYPES = ["track", "artist", "release"];
const VALID_SIZES = [4, 8, 16, 32];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export async function GET(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const userId = sp.get("userId");
  const entityType = sp.get("entityType");
  const status = sp.get("status");
  const cursor = sp.get("cursor");
  const limit = Math.min(parseInt(sp.get("limit") ?? "20", 10) || 20, 50);

  const where: Record<string, unknown> = {};
  if (userId) where.userId = userId;
  if (entityType && VALID_TYPES.includes(entityType)) where.entityType = entityType;
  if (status) where.status = status;

  const brackets = await prisma.bracket.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      user: { select: { id: true, name: true, image: true } },
      _count: { select: { matchups: true } },
      matchups: {
        where: { round: 0 },
        take: 4,
        orderBy: { position: "asc" },
        select: { entity1Image: true, entity2Image: true },
      },
    },
  });

  const hasMore = brackets.length > limit;
  const results = hasMore ? brackets.slice(0, limit) : brackets;

  return NextResponse.json({
    brackets: results.map((b) => ({
      id: b.id,
      title: b.title,
      description: b.description,
      entityType: b.entityType,
      size: b.size,
      status: b.status,
      isPublic: b.isPublic,
      createdAt: b.createdAt,
      user: b.user,
      matchupCount: b._count.matchups,
      previewImages: b.matchups
        .flatMap((m) => [m.entity1Image, m.entity2Image])
        .filter(Boolean)
        .slice(0, 4),
    })),
    nextCursor: hasMore ? results[results.length - 1].id : null,
  });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { title, description, entityType, size, entities } = body;

  if (!title || typeof title !== "string") {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }
  if (!entityType || !VALID_TYPES.includes(entityType)) {
    return NextResponse.json({ error: "Invalid entityType" }, { status: 400 });
  }
  if (!size || !VALID_SIZES.includes(size)) {
    return NextResponse.json({ error: "Size must be 4, 8, 16, or 32" }, { status: 400 });
  }
  if (!Array.isArray(entities) || entities.length !== size) {
    return NextResponse.json({ error: `Need exactly ${size} entities` }, { status: 400 });
  }

  const shuffled = shuffle(entities);
  const matchups: { round: number; position: number; entity1Id: string; entity1Name: string; entity1Image: string | null; entity2Id: string; entity2Name: string; entity2Image: string | null }[] = [];

  for (let i = 0; i < shuffled.length; i += 2) {
    matchups.push({
      round: 0,
      position: i / 2,
      entity1Id: shuffled[i].id,
      entity1Name: shuffled[i].name,
      entity1Image: shuffled[i].image || null,
      entity2Id: shuffled[i + 1].id,
      entity2Name: shuffled[i + 1].name,
      entity2Image: shuffled[i + 1].image || null,
    });
  }

  const bracket = await prisma.bracket.create({
    data: {
      userId: user.id,
      title,
      description: description || null,
      entityType,
      size,
      matchups: { create: matchups },
    },
    include: {
      user: { select: { id: true, name: true, image: true } },
      matchups: { orderBy: [{ round: "asc" }, { position: "asc" }] },
    },
  });

  return NextResponse.json(bracket, { status: 201 });
}
