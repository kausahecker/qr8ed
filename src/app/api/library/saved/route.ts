import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const type = req.nextUrl.searchParams.get("type");
  const where: { userId: string; type?: string } = { userId: user.id };
  if (type) where.type = type;

  const items = await prisma.savedItem.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { type, entityId, name, artist, image, slug } = await req.json();
  if (!type || !entityId || !name || !slug) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const existing = await prisma.savedItem.findFirst({
    where: { userId: user.id, type, slug },
  });

  const item = existing
    ? await prisma.savedItem.update({
        where: { id: existing.id },
        data: { entityId, name, artist: artist ?? null, image: image ?? null },
      })
    : await prisma.savedItem.upsert({
        where: { userId_type_entityId: { userId: user.id, type, entityId } },
        create: { userId: user.id, type, entityId, name, artist: artist ?? null, image: image ?? null, slug },
        update: { name, artist: artist ?? null, image: image ?? null, slug },
      });

  return NextResponse.json({ item });
}

export async function DELETE(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { type, entityId, slug } = await req.json();
  if (!type || (!entityId && !slug)) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  await prisma.savedItem.deleteMany({
    where: {
      userId: user.id,
      type,
      OR: [
        ...(entityId ? [{ entityId }] : []),
        ...(slug ? [{ slug }] : []),
      ],
    },
  });

  return NextResponse.json({ ok: true });
}
