import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const snippets = await prisma.snippet.findMany({
    where: { userId: user.id },
    include: { track: { include: { artist: true, release: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ snippets });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { trackId, snippetUrl, waveform, startTime, endTime, title } = await req.json();
  if (!trackId || !snippetUrl) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const snippet = await prisma.snippet.upsert({
    where: { userId_trackId: { userId: user.id, trackId } },
    create: {
      userId: user.id,
      trackId,
      snippetUrl,
      waveform: waveform ?? [],
      startTime: startTime ?? 0,
      endTime: endTime ?? 30,
      title: title ?? null,
    },
    update: {
      snippetUrl,
      waveform: waveform ?? [],
      startTime: startTime ?? 0,
      endTime: endTime ?? 30,
      title: title ?? null,
    },
  });

  return NextResponse.json({ snippet });
}

export async function DELETE(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await req.json();
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await prisma.snippet.deleteMany({
    where: { id, userId: user.id },
  });

  return NextResponse.json({ ok: true });
}
