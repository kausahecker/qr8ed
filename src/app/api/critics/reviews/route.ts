import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

const VALID_TYPES = ["track", "artist", "release", "playlist"];

async function resolveEntity(entityType: string, entityId: string) {
  if (entityType === "track") {
    const t = await prisma.track.findUnique({ where: { id: entityId }, select: { name: true, image: true, artist: { select: { name: true } } } });
    return t ? { entityName: t.name, entityImage: t.image, entityArtist: t.artist.name } : null;
  }
  if (entityType === "artist") {
    const a = await prisma.artist.findUnique({ where: { id: entityId }, select: { name: true, image: true } });
    return a ? { entityName: a.name, entityImage: a.image, entityArtist: null } : null;
  }
  if (entityType === "release") {
    const r = await prisma.release.findUnique({ where: { id: entityId }, select: { name: true, image: true, artist: { select: { name: true } } } });
    return r ? { entityName: r.name, entityImage: r.image, entityArtist: r.artist.name } : null;
  }
  if (entityType === "playlist") {
    const p = await prisma.playlist.findFirst({ where: { id: entityId }, select: { name: true, image: true, owner: true } });
    return p ? { entityName: p.name, entityImage: p.image, entityArtist: p.owner } : null;
  }
  return null;
}

export async function GET(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const entityType = req.nextUrl.searchParams.get("entityType");
  const entityId = req.nextUrl.searchParams.get("entityId");
  const userId = req.nextUrl.searchParams.get("userId");
  const cursor = req.nextUrl.searchParams.get("cursor");
  const limit = Math.min(parseInt(req.nextUrl.searchParams.get("limit") ?? "20") || 20, 50);

  const where: Record<string, unknown> = {};
  if (entityType && VALID_TYPES.includes(entityType)) where.entityType = entityType;
  if (entityId) where.entityId = entityId;
  if (userId) where.userId = userId;

  const [reviews, total] = await Promise.all([
    prisma.review.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        user: { select: { id: true, name: true, image: true } },
        _count: { select: { threads: true } },
      },
    }),
    prisma.review.count({ where }),
  ]);

  let aggregate = null;
  if (entityType && entityId) {
    const agg = await prisma.review.aggregate({
      where: { entityType, entityId },
      _avg: { rating: true },
      _count: true,
    });
    aggregate = { averageRating: agg._avg.rating ?? 0, totalReviews: agg._count };
  }

  const hasMore = reviews.length > limit;
  if (hasMore) reviews.pop();

  const enriched = await Promise.all(
    reviews.map(async (r) => {
      const entity = await resolveEntity(r.entityType, r.entityId);
      return { ...r, ...(entity ?? { entityName: null, entityImage: null, entityArtist: null }) };
    })
  );

  return NextResponse.json({
    reviews: enriched,
    total,
    aggregate,
    nextCursor: hasMore ? reviews[reviews.length - 1]?.id : null,
  });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { entityType, entityId, title, body: reviewBody, rating, spoiler } = body;

  if (!entityType || !entityId || !VALID_TYPES.includes(entityType)) {
    return NextResponse.json({ error: "Invalid entityType" }, { status: 400 });
  }
  if (!title || typeof title !== "string" || title.trim().length === 0) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }
  if (!reviewBody || typeof reviewBody !== "string" || reviewBody.trim().length === 0) {
    return NextResponse.json({ error: "Body is required" }, { status: 400 });
  }
  if (typeof rating !== "number" || rating < 1 || rating > 5) {
    return NextResponse.json({ error: "Rating must be 1-5" }, { status: 400 });
  }

  const [review] = await prisma.$transaction([
    prisma.review.upsert({
      where: { userId_entityType_entityId: { userId: user.id, entityType, entityId } },
      create: {
        userId: user.id,
        entityType,
        entityId,
        title: title.trim(),
        body: reviewBody.trim(),
        rating,
        spoiler: !!spoiler,
      },
      update: {
        title: title.trim(),
        body: reviewBody.trim(),
        rating,
        spoiler: !!spoiler,
      },
      include: {
        user: { select: { id: true, name: true, image: true } },
        _count: { select: { threads: true } },
      },
    }),
    prisma.rating.upsert({
      where: { userId_entityType_entityId: { userId: user.id, entityType, entityId } },
      create: { userId: user.id, entityType, entityId, value: rating },
      update: { value: rating },
    }),
  ]);

  const entity = await resolveEntity(entityType, entityId);

  return NextResponse.json({
    ...review,
    ...(entity ?? { entityName: null, entityImage: null, entityArtist: null }),
  });
}
