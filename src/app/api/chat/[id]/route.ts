import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const member = await prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId: id, userId: session.user.id } },
  });
  if (!member) return NextResponse.json({ error: "Not a member" }, { status: 403 });

  const conversation = await prisma.conversation.findUnique({
    where: { id },
    include: { members: { include: { user: { select: { id: true, name: true, image: true } } } } },
  });
  if (!conversation) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.conversationMember.update({
    where: { conversationId_userId: { conversationId: id, userId: session.user.id } },
    data: { lastReadAt: new Date() },
  });

  const otherMembers = conversation.members.filter((m) => m.userId !== session.user!.id).map((m) => m.user);
  return NextResponse.json({
    conversation: {
      id: conversation.id,
      isGroup: conversation.isGroup,
      name: conversation.isGroup ? conversation.name : otherMembers[0]?.name ?? "Unknown",
      image: conversation.isGroup ? conversation.image : otherMembers[0]?.image ?? null,
      members: conversation.members.map((m) => m.user),
    },
  });
}
