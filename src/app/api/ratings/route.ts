import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

const VALID_TYPES = ["track", "artist", "release", "playlist"];

export async function GET(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const entityType = req.nextUrl.searchParams.get("entityType");
  const entityId = req.nextUrl.searchParams.get("entityId");
  if (!entityType || !entityId || !VALID_TYPES.includes(entityType)) {
    return NextResponse.json({ error: "Missing entityType or entityId" }, { status: 400 });
  }

  const rating = await prisma.rating.findUnique({
    where: { userId_entityType_entityId: { userId: user.id, entityType, entityId } },
    select: { value: true },
  });

  return NextResponse.json({ value: rating?.value ?? 0 });
}

export async function PUT(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { entityType, entityId, value } = body;
  if (!entityType || !entityId || !VALID_TYPES.includes(entityType)) {
    return NextResponse.json({ error: "Invalid entityType or entityId" }, { status: 400 });
  }
  if (typeof value !== "number" || value < 1 || value > 5) {
    return NextResponse.json({ error: "Value must be 1-5" }, { status: 400 });
  }

  const rating = await prisma.rating.upsert({
    where: { userId_entityType_entityId: { userId: user.id, entityType, entityId } },
    create: { userId: user.id, entityType, entityId, value },
    update: { value },
  });

  return NextResponse.json({ value: rating.value });
}

export async function DELETE(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { entityType, entityId } = body;
  if (!entityType || !entityId) {
    return NextResponse.json({ error: "Missing entityType or entityId" }, { status: 400 });
  }

  await prisma.rating.deleteMany({
    where: { userId: user.id, entityType, entityId },
  });

  return NextResponse.json({ value: 0 });
}
