import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { preferences: true } });
  return NextResponse.json({ preferences: (dbUser?.preferences as Record<string, unknown>) ?? {} });
}

export async function PUT(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const key = body.key as string;
  const value = body.value;
  if (!key) return NextResponse.json({ error: "Missing key" }, { status: 400 });

  const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { preferences: true } });
  const prefs = (dbUser?.preferences as Record<string, unknown>) ?? {};
  prefs[key] = value;

  await prisma.user.update({ where: { id: user.id }, data: { preferences: prefs } });
  return NextResponse.json({ preferences: prefs });
}
