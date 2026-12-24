import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

const ADMIN_EMAIL = "kaushikpr23@gmail.com";

export async function POST(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { entityType, entityId, field, reason, description } = body;

  if (!entityType || !entityId || !reason) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  if (!["track", "artist", "release"].includes(entityType)) {
    return NextResponse.json({ error: "Invalid entity type" }, { status: 400 });
  }

  if (!["wrong_data", "wrong_match", "missing_data", "duplicate", "other"].includes(reason)) {
    return NextResponse.json({ error: "Invalid reason" }, { status: 400 });
  }

  const report = await prisma.report.create({
    data: {
      userId: user.id,
      entityType,
      entityId,
      field: field || null,
      reason,
      description: description || null,
    },
  });

  return NextResponse.json({ report }, { status: 201 });
}

export async function GET(req: NextRequest) {
  const user = await getAuthUser();
  if (!user || user.email !== ADMIN_EMAIL) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(req.url);
  const status = url.searchParams.get("status") || "open";
  const entityType = url.searchParams.get("entityType");
  const page = parseInt(url.searchParams.get("page") || "1");
  const limit = 50;

  const where: Record<string, unknown> = {};
  if (status !== "all") where.status = status;
  if (entityType) where.entityType = entityType;

  const [reports, total] = await Promise.all([
    prisma.report.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
      },
    }),
    prisma.report.count({ where }),
  ]);

  const enriched = await Promise.all(
    reports.map(async (r) => {
      let entity: { name: string; slug: string; image?: string | null } | null = null;
      if (r.entityType === "track") {
        entity = await prisma.track.findUnique({ where: { id: r.entityId }, select: { name: true, slug: true, image: true } });
      } else if (r.entityType === "artist") {
        entity = await prisma.artist.findUnique({ where: { id: r.entityId }, select: { name: true, slug: true, image: true } });
      } else if (r.entityType === "release") {
        entity = await prisma.release.findUnique({ where: { id: r.entityId }, select: { name: true, slug: true, image: true } });
      }
      return { ...r, entity };
    })
  );

  return NextResponse.json({ reports: enriched, total, page, pages: Math.ceil(total / limit) });
}
