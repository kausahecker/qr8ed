import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const me = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!me) return NextResponse.json({ friends: [], pending: [] });

  const friendships = await prisma.friendship.findMany({
    where: {
      OR: [
        { senderId: me.id },
        { receiverId: me.id },
      ],
    },
    include: {
      sender: { select: { id: true, name: true, image: true } },
      receiver: { select: { id: true, name: true, image: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const friends = friendships
    .filter((f) => f.status === "accepted")
    .map((f) => f.senderId === me.id ? f.receiver : f.sender);

  const pending = friendships
    .filter((f) => f.status === "pending" && f.receiverId === me.id)
    .map((f) => ({
      friendshipId: f.id,
      user: f.sender,
      createdAt: f.createdAt,
    }));

  const outgoing = friendships
    .filter((f) => f.status === "pending" && f.senderId === me.id)
    .map((f) => f.receiver);

  return NextResponse.json({ friends, pending, outgoing });
}
