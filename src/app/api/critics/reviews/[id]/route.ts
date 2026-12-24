import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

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

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const review = await prisma.review.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, image: true } },
      _count: { select: { threads: true } },
    },
  });

  if (!review) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const entity = await resolveEntity(review.entityType, review.entityId);

  return NextResponse.json({
    ...review,
    ...(entity ?? { entityName: null, entityImage: null, entityArtist: null }),
  });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const existing = await prisma.review.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.userId !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (typeof body.title === "string" && body.title.trim()) data.title = body.title.trim();
  if (typeof body.body === "string" && body.body.trim()) data.body = body.body.trim();
  if (typeof body.rating === "number" && body.rating >= 1 && body.rating <= 5) data.rating = body.rating;
  if (typeof body.spoiler === "boolean") data.spoiler = body.spoiler;

  const review = await prisma.review.update({
    where: { id },
    data,
    include: {
      user: { select: { id: true, name: true, image: true } },
      _count: { select: { threads: true } },
    },
  });

  if (typeof data.rating === "number") {
    await prisma.rating.upsert({
      where: { userId_entityType_entityId: { userId: user.id, entityType: existing.entityType, entityId: existing.entityId } },
      create: { userId: user.id, entityType: existing.entityType, entityId: existing.entityId, value: data.rating as number },
      update: { value: data.rating as number },
    });
  }

  const entity = await resolveEntity(existing.entityType, existing.entityId);

  return NextResponse.json({
    ...review,
    ...(entity ?? { entityName: null, entityImage: null, entityArtist: null }),
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const existing = await prisma.review.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.userId !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await prisma.$transaction([
    prisma.review.delete({ where: { id } }),
    prisma.rating.deleteMany({ where: { userId: user.id, entityType: existing.entityType, entityId: existing.entityId } }),
  ]);

  return NextResponse.json({ ok: true });
}
