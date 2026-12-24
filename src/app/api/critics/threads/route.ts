import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET(req: NextRequest) {
  const user = await getAuthUser();
  const sp = req.nextUrl.searchParams;
  const category = sp.get("category");
  const entityType = sp.get("entityType");
  const entityId = sp.get("entityId");
  const reviewId = sp.get("reviewId");
  const tierListId = sp.get("tierListId");
  const bracketId = sp.get("bracketId");
  const cursor = sp.get("cursor");
  const limit = Math.min(parseInt(sp.get("limit") ?? "20", 10) || 20, 50);

  const where: Record<string, unknown> = {};
  if (category) where.category = category;
  if (entityType && entityId) {
    where.entityType = entityType;
    where.entityId = entityId;
  }
  if (reviewId) where.reviewId = reviewId;
  if (tierListId) where.tierListId = tierListId;
  if (bracketId) where.bracketId = bracketId;
  if (cursor) where.createdAt = { lt: new Date(cursor) };

  const threads = await prisma.criticThread.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
    include: {
      user: { select: { id: true, name: true, image: true } },
      _count: { select: { replies: true } },
      votes: { select: { value: true, userId: true } },
    },
  });

  const hasMore = threads.length > limit;
  const items = hasMore ? threads.slice(0, limit) : threads;

  const result = items.map((t) => {
    const score = t.votes.reduce((s, v) => s + v.value, 0);
    const myVote = user ? t.votes.find((v) => v.userId === user.id)?.value ?? 0 : 0;
    const { votes: _, ...rest } = t;
    return { ...rest, score, myVote, replyCount: t._count.replies };
  });

  return NextResponse.json({
    threads: result,
    nextCursor: hasMore ? items[items.length - 1].createdAt.toISOString() : null,
  });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { title, body: content, category, entityType, entityId, entityName, entityImage, reviewId, tierListId, bracketId } = body;

  if (!title?.trim() || !content?.trim()) {
    return NextResponse.json({ error: "Title and body required" }, { status: 400 });
  }

  const thread = await prisma.criticThread.create({
    data: {
      userId: user.id,
      title: title.trim(),
      body: content.trim(),
      category: category || "general",
      entityType: entityType || null,
      entityId: entityId || null,
      entityName: entityName || null,
      entityImage: entityImage || null,
      reviewId: reviewId || null,
      tierListId: tierListId || null,
      bracketId: bracketId || null,
    },
    include: {
      user: { select: { id: true, name: true, image: true } },
    },
  });

  return NextResponse.json(thread, { status: 201 });
}
