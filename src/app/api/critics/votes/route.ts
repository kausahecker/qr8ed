import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function PUT(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { threadId, replyId, value } = body;

  if ((!threadId && !replyId) || (threadId && replyId)) {
    return NextResponse.json({ error: "Provide exactly one of threadId or replyId" }, { status: 400 });
  }
  if (value !== 1 && value !== -1) {
    return NextResponse.json({ error: "Value must be 1 or -1" }, { status: 400 });
  }

  if (threadId) {
    const vote = await prisma.criticVote.upsert({
      where: { userId_threadId: { userId: user.id, threadId } },
      create: { userId: user.id, threadId, value },
      update: { value },
    });
    return NextResponse.json({ value: vote.value });
  }

  const vote = await prisma.criticVote.upsert({
    where: { userId_replyId: { userId: user.id, replyId } },
    create: { userId: user.id, replyId, value },
    update: { value },
  });
  return NextResponse.json({ value: vote.value });
}

export async function DELETE(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { threadId, replyId } = body;

  if (!threadId && !replyId) {
    return NextResponse.json({ error: "Provide threadId or replyId" }, { status: 400 });
  }

  if (threadId) {
    await prisma.criticVote.deleteMany({ where: { userId: user.id, threadId } });
  }
  if (replyId) {
    await prisma.criticVote.deleteMany({ where: { userId: user.id, replyId } });
  }

  return NextResponse.json({ ok: true });
}
