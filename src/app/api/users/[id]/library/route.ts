import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: targetUserId } = await params;

  const friendship = await prisma.friendship.findFirst({
    where: {
      status: "accepted",
      OR: [
        { senderId: user.id, receiverId: targetUserId },
        { senderId: targetUserId, receiverId: user.id },
      ],
    },
  });

  if (!friendship) {
    return NextResponse.json({ error: "Not friends" }, { status: 403 });
  }

  const playlists = await prisma.playlist.findMany({
    where: { userId: targetUserId },
    orderBy: { createdAt: "desc" },
  });

  const targetUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, name: true, image: true },
  });

  return NextResponse.json({
    user: targetUser,
    playlists: playlists.map((p) => ({
      id: p.id,
      spotifyId: p.spotifyId,
      source: p.source,
      name: p.name,
      image: p.image,
      tracks: p.tracks,
      owner: p.owner,
    })),
  });
}
