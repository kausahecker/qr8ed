import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

async function resolveUserId(request: NextRequest): Promise<string | null> {
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const key = authHeader.slice(7);
    const apiKey = await prisma.apiKey.findUnique({
      where: { key },
      select: { userId: true },
    });
    if (apiKey) return apiKey.userId;
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    select: { id: true },
  });
  return user?.id ?? null;
}

export async function POST(request: NextRequest) {
  const userId = await resolveUserId(request);
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body?.track || !body?.artist) {
    return NextResponse.json(
      { error: "track and artist are required" },
      { status: 400 }
    );
  }

  const timestamp = body.timestamp ? new Date(body.timestamp) : new Date();

  const thirtySecondsAgo = new Date(timestamp.getTime() - 30_000);
  const duplicate = await prisma.scrobble.findFirst({
    where: {
      userId,
      track: body.track,
      artist: body.artist,
      timestamp: { gte: thirtySecondsAgo },
    },
  });

  if (duplicate) {
    return NextResponse.json({ status: "duplicate_skipped" }, { status: 200 });
  }

  const scrobble = await prisma.scrobble.create({
    data: {
      userId,
      track: body.track,
      artist: body.artist,
      album: body.album ?? null,
      timestamp,
      source: body.source ?? "scrobbler",
    },
  });

  return NextResponse.json({ id: scrobble.id }, { status: 201 });
}
