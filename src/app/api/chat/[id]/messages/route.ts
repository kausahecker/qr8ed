import { getServerSession } from "next-auth";
import { NextResponse, NextRequest } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const member = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId: id, userId: session.user.id } },
  });
  if (!member) return NextResponse.json({ error: "Not a member" }, { status: 403 });

  const cursor = req.nextUrl.searchParams.get("cursor");
  const after = req.nextUrl.searchParams.get("after");

  const messages = await prisma.message.findMany({
    where: {
      conversationId: id,
      ...(cursor ? { createdAt: { lt: new Date(cursor) } } : {}),
      ...(after ? { createdAt: { gt: new Date(after) } } : {}),
    },
    orderBy: { createdAt: after ? "asc" : "desc" },
    take: after ? 100 : 50,
    include: { sender: { select: { id: true, name: true, image: true } } },
  });

  await prisma.conversationMember.update({
    where: { conversationId_userId: { conversationId: id, userId: session.user.id } },
    data: { lastReadAt: new Date() },
  });

  return NextResponse.json({ messages: after ? messages : messages.reverse() });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const member = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId: id, userId: session.user.id } },
  });
  if (!member) return NextResponse.json({ error: "Not a member" }, { status: 403 });

  const { content, entityType, entityId, entityName, entityImage, entityArtist } = (await req.json()) as {
    content: string; entityType?: string; entityId?: string; entityName?: string; entityImage?: string; entityArtist?: string;
  };
  if (!content?.trim() && !entityType) return NextResponse.json({ error: "Empty message" }, { status: 400 });

  const message = await prisma.message.create({
    data: {
      conversationId: id, senderId: session.user.id, content: (content ?? "").trim(),
      ...(entityType && { entityType, entityId, entityName, entityImage, entityArtist }),
    },
    include: { sender: { select: { id: true, name: true, image: true } } },
  });

  await prisma.conversation.update({ where: { id }, data: { updatedAt: new Date() } });

  return NextResponse.json({ message });
}
