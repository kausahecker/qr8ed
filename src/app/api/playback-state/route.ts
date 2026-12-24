import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const u = await prisma.user.findUnique({
    where: { id: user.id },
    select: { playbackState: true },
  });

  return NextResponse.json({ state: u?.playbackState ?? null });
}

export async function POST(request: NextRequest) {
  return PUT(request);
}

export async function PUT(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const state = {
    videoId: body.videoId ?? null,
    track: body.track ?? null,
    queue: Array.isArray(body.queue) ? body.queue : [],
    queueIndex: typeof body.queueIndex === "number" ? body.queueIndex : -1,
    position: typeof body.position === "number" ? body.position : 0,
    duration: typeof body.duration === "number" ? body.duration : 0,
    shuffle: !!body.shuffle,
    repeat: body.repeat ?? "off",
    volume: typeof body.volume === "number" ? body.volume : 100,
    updatedAt: Date.now(),
  };

  await prisma.user.update({
    where: { id: user.id },
    data: { playbackState: state as any },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await prisma.user.update({
    where: { id: user.id },
    data: { playbackState: null as any },
  });

  return NextResponse.json({ ok: true });
}
