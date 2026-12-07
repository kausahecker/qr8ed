import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";
import { randomBytes } from "crypto";

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const keys = await prisma.apiKey.findMany({
    where: { userId: user.id },
    select: { id: true, name: true, createdAt: true, key: true },
  });

  return NextResponse.json({
    keys: keys.map((k) => ({
      id: k.id,
      name: k.name,
      createdAt: k.createdAt,
      hint: `...${k.key.slice(-4)}`,
    })),
  });
}

export async function POST() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const key = `qr8_${randomBytes(24).toString("hex")}`;

  const apiKey = await prisma.apiKey.create({
    data: {
      userId: user.id,
      key,
    },
  });

  return NextResponse.json({ id: apiKey.id, key }, { status: 201 });
}
