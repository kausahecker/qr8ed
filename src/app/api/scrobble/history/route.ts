import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = req.nextUrl;
  const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") ?? "50", 10) || 50));
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    prisma.scrobble.findMany({
      where: { userId: user.id },
      orderBy: { timestamp: "desc" },
      skip,
      take: limit,
    }),
    prisma.scrobble.count({ where: { userId: user.id } }),
  ]);

  return NextResponse.json({
    items: items.map((s) => ({
      id: s.id,
      track: s.track,
      artist: s.artist,
      release: s.release,
      image: s.image,
      device: s.device,
      app: s.app,
      source: s.source,
      clientId: s.clientId,
      timestamp: s.timestamp,
    })),
    total,
    page,
    totalPages: Math.ceil(total / limit),
  });
}
