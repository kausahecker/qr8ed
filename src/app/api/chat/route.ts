import { getServerSession } from "next-auth";
import { NextResponse, NextRequest } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = session.user.id;

  const memberships = await prisma.conversationMember.findMany({
    where: { userId },
    include: {
      conversation: {
        include: {
          members: { include: { user: { select: { id: true, name: true, image: true } } } },
          messages: { orderBy: { createdAt: "desc" }, take: 1, include: { sender: { select: { id: true, name: true } } } },
        },
      },
    },
    orderBy: { conversation: { updatedAt: "desc" } },
  });

  const conversations = memberships.map((m) => {
    const conv = m.conversation;
    const otherMembers = conv.members.filter((cm) => cm.userId !== userId).map((cm) => cm.user);
    const lastMessage = conv.messages[0] ?? null;
    const unread = lastMessage && lastMessage.createdAt > m.lastReadAt;
    return {
      id: conv.id,
      isGroup: conv.isGroup,
      name: conv.isGroup ? conv.name : otherMembers[0]?.name ?? "Unknown",
      image: conv.isGroup ? conv.image : otherMembers[0]?.image ?? null,
      members: otherMembers,
      lastMessage: lastMessage ? {
        content: lastMessage.content, senderName: lastMessage.sender.name, createdAt: lastMessage.createdAt, senderId: lastMessage.senderId,
        entityType: lastMessage.entityType, entityName: lastMessage.entityName,
      } : null,
      unread,
    };
  });

  return NextResponse.json({ conversations });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = session.user.id;

  const body = await req.json();
  const { userIds, isGroup, name } = body as { userIds: string[]; isGroup?: boolean; name?: string };

  if (!userIds?.length) return NextResponse.json({ error: "No users specified" }, { status: 400 });

  const allMembers = [userId, ...userIds.filter((id: string) => id !== userId)];

  if (!isGroup && allMembers.length === 2) {
    const existing = await prisma.conversation.findFirst({
      where: {
        isGroup: false,
        members: { every: { userId: { in: allMembers } } },
        AND: [
          { members: { some: { userId: allMembers[0] } } },
          { members: { some: { userId: allMembers[1] } } },
        ],
      },
      include: { members: { include: { user: { select: { id: true, name: true, image: true } } } } },
    });
    if (existing) {
      const other = existing.members.filter((m) => m.userId !== userId).map((m) => m.user);
      return NextResponse.json({
        conversation: { id: existing.id, isGroup: false, name: other[0]?.name ?? "Unknown", image: other[0]?.image ?? null, members: other },
      });
    }
  }

  const conversation = await prisma.conversation.create({
    data: {
      isGroup: isGroup ?? allMembers.length > 2,
      name: isGroup ? name : null,
      members: { create: allMembers.map((id) => ({ userId: id })) },
    },
    include: { members: { include: { user: { select: { id: true, name: true, image: true } } } } },
  });

  const otherMembers = conversation.members.filter((m) => m.userId !== userId).map((m) => m.user);
  return NextResponse.json({
    conversation: {
      id: conversation.id,
      isGroup: conversation.isGroup,
      name: conversation.isGroup ? conversation.name : otherMembers[0]?.name ?? "Unknown",
      image: conversation.isGroup ? conversation.image : otherMembers[0]?.image ?? null,
      members: otherMembers,
    },
  });
}
