import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getAuthUser();
  const sp = req.nextUrl.searchParams;
  const cursor = sp.get("cursor");
  const limit = Math.min(parseInt(sp.get("limit") ?? "30", 10) || 30, 100);

  const where: Record<string, unknown> = { threadId: id };
  if (cursor) where.createdAt = { lt: new Date(cursor) };

  const replies = await prisma.criticReply.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
    include: {
      user: { select: { id: true, name: true, image: true } },
      votes: { select: { value: true, userId: true } },
    },
  });

  const hasMore = replies.length > limit;
  const items = hasMore ? replies.slice(0, limit) : replies;

  const result = items.map((r) => {
    const score = r.votes.reduce((s, v) => s + v.value, 0);
    const myVote = user ? r.votes.find((v) => v.userId === user.id)?.value ?? 0 : 0;
    const { votes: _, ...rest } = r;
    return { ...rest, score, myVote };
  });

  return NextResponse.json({
    replies: result,
    nextCursor: hasMore ? items[items.length - 1].createdAt.toISOString() : null,
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const thread = await prisma.criticThread.findUnique({ where: { id }, select: { id: true, locked: true } });
  if (!thread) return NextResponse.json({ error: "Thread not found" }, { status: 404 });
  if (thread.locked) return NextResponse.json({ error: "Thread is locked" }, { status: 403 });

  const body = await req.json();
  if (!body.body?.trim()) {
    return NextResponse.json({ error: "Body required" }, { status: 400 });
  }

  if (body.parentId) {
    const parent = await prisma.criticReply.findUnique({ where: { id: body.parentId }, select: { threadId: true } });
    if (!parent || parent.threadId !== id) {
      return NextResponse.json({ error: "Invalid parent reply" }, { status: 400 });
    }
  }

  const reply = await prisma.criticReply.create({
    data: {
      threadId: id,
      userId: user.id,
      body: body.body.trim(),
      parentId: body.parentId || null,
    },
    include: {
      user: { select: { id: true, name: true, image: true } },
    },
  });

  return NextResponse.json(reply, { status: 201 });
}
