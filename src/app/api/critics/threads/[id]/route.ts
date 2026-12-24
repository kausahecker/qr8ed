import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getAuthUser();

  const thread = await prisma.criticThread.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, image: true } },
      _count: { select: { replies: true } },
      votes: { select: { value: true, userId: true } },
      review: { select: { id: true, title: true, entityType: true, entityId: true, rating: true } },
      tierList: { select: { id: true, title: true, entityType: true } },
      bracket: { select: { id: true, title: true, entityType: true, status: true } },
    },
  });

  if (!thread) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const score = thread.votes.reduce((s, v) => s + v.value, 0);
  const myVote = user ? thread.votes.find((v) => v.userId === user.id)?.value ?? 0 : 0;
  const { votes: _, ...rest } = thread;

  return NextResponse.json({ ...rest, score, myVote, replyCount: thread._count.replies });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const existing = await prisma.criticThread.findUnique({ where: { id }, select: { userId: true } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.userId !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const data: Record<string, string> = {};
  if (body.title?.trim()) data.title = body.title.trim();
  if (body.body?.trim()) data.body = body.body.trim();
  if (body.category) data.category = body.category;

  const updated = await prisma.criticThread.update({
    where: { id },
    data,
    include: { user: { select: { id: true, name: true, image: true } } },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const existing = await prisma.criticThread.findUnique({ where: { id }, select: { userId: true } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.userId !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await prisma.criticThread.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
