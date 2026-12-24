import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const url = new URL(req.url);
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "20"), 50);
  const cursor = url.searchParams.get("cursor");

  const plays = await prisma.tierListPlay.findMany({
    where: { tierListId: id },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      user: { select: { id: true, name: true, image: true } },
      items: { orderBy: { position: "asc" } },
    },
  });

  const hasMore = plays.length > limit;
  const results = plays.slice(0, limit);

  return NextResponse.json({
    plays: results.map(p => ({
      id: p.id,
      user: p.user,
      createdAt: p.createdAt,
      tiers: p.items.reduce((acc, item) => {
        if (!acc[item.tier]) acc[item.tier] = [];
        acc[item.tier].push(item);
        return acc;
      }, {} as Record<string, typeof p.items>),
    })),
    nextCursor: hasMore ? results[results.length - 1].id : null,
  });
}
