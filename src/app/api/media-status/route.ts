import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";
import { publishState } from "@/lib/media-events";

// POST: Windows app pushes its current playback state
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const state = {
    track: body.track ?? null,
    artist: body.artist ?? null,
    release: body.release ?? null,
    image: body.image ?? null,
    playbackStatus: body.playbackStatus ?? "unknown",
    position: body.position ?? 0,
    duration: body.duration ?? 0,
    volume: body.volume ?? null,
    controls: body.controls ?? null,
    app: body.app ?? null,
    audioDevice: body.audioDevice ?? null,
    ts: Date.now(),
  };

  // Push to SSE subscribers instantly
  publishState(user.id, state);

  // Persist to DB as fallback for new connections
  await prisma.user.update({
    where: { id: user.id },
    data: { mediaState: JSON.stringify(state) },
  });

  return NextResponse.json({ ok: true });
}

// GET: Web app polls for current playback state from desktop
export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const u = await prisma.user.findUnique({
    where: { id: user.id },
    select: { mediaState: true },
  });

  if (!u?.mediaState) return NextResponse.json({ state: null });

  try {
    const state = JSON.parse(u.mediaState);
    const age = Date.now() - (state.ts ?? 0);
    // Expire after 60 seconds of no updates
    if (age > 60000) return NextResponse.json({ state: null });
    return NextResponse.json({ state });
  } catch {
    return NextResponse.json({ state: null });
  }
}
