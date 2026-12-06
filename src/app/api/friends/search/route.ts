import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();
  if (!q || q.length < 2) {
    return NextResponse.json({ users: [] });
  }

  const me = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!me) return NextResponse.json({ users: [] });

  const users = await prisma.user.findMany({
    where: {
      AND: [
        { id: { not: me.id } },
        {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        },
      ],
    },
    select: { id: true, name: true, image: true },
    take: 10,
  });

  const friendships = await prisma.friendship.findMany({
    where: {
      OR: [
        { senderId: me.id, receiverId: { in: users.map((u) => u.id) } },
        { receiverId: me.id, senderId: { in: users.map((u) => u.id) } },
      ],
    },
  });

  const friendshipMap = new Map<string, { status: string; direction: "sent" | "received" }>();
  for (const f of friendships) {
    if (f.senderId === me.id) {
      friendshipMap.set(f.receiverId, { status: f.status, direction: "sent" });
    } else {
      friendshipMap.set(f.senderId, { status: f.status, direction: "received" });
    }
  }

  return NextResponse.json({
    users: users.map((u) => ({
      ...u,
      friendship: friendshipMap.get(u.id) ?? null,
    })),
  });
}
