import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { userId } = await req.json() as { userId: string };
  if (!userId) {
    return NextResponse.json({ error: "Missing userId" }, { status: 400 });
  }

  const me = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!me) return NextResponse.json({ error: "User not found" }, { status: 404 });
  if (me.id === userId) return NextResponse.json({ error: "Cannot add yourself" }, { status: 400 });

  const existing = await prisma.friendship.findFirst({
    where: {
      OR: [
        { senderId: me.id, receiverId: userId },
        { senderId: userId, receiverId: me.id },
      ],
    },
  });

  if (existing) {
    if (existing.status === "accepted") {
      return NextResponse.json({ error: "Already friends" }, { status: 400 });
    }
    if (existing.status === "pending") {
      if (existing.receiverId === me.id) {
        const updated = await prisma.friendship.update({
          where: { id: existing.id },
          data: { status: "accepted" },
        });
        return NextResponse.json({ friendship: updated });
      }
      return NextResponse.json({ error: "Request already sent" }, { status: 400 });
    }
    if (existing.status === "rejected") {
      const updated = await prisma.friendship.update({
        where: { id: existing.id },
        data: { senderId: me.id, receiverId: userId, status: "pending" },
      });
      return NextResponse.json({ friendship: updated });
    }
  }

  const friendship = await prisma.friendship.create({
    data: { senderId: me.id, receiverId: userId },
  });

  return NextResponse.json({ friendship });
}
