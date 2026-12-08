import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";
import { publishCommand } from "@/lib/media-events";

// POST: send a media control command
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const action = body?.action;
  if (!action || !["play", "pause", "playpause", "next", "prev", "volume", "seek"].includes(action)) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  // Push to SSE subscribers (desktop) instantly
  publishCommand(user.id, { action, value: body?.value, ts: Date.now() });

  // Persist to DB as fallback for desktop polling
  let cmd = `${action}:${Date.now()}`;
  if (action === "volume" && body?.value != null) {
    cmd = `volume:${body.value}:${Date.now()}`;
  } else if (action === "seek" && body?.value != null) {
    cmd = `seek:${body.value}:${Date.now()}`;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { mediaCommand: cmd },
  });

  return NextResponse.json({ ok: true });
}

// GET: desktop app polls for pending command
export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const u = await prisma.user.findUnique({
    where: { id: user.id },
    select: { mediaCommand: true },
  });

  if (!u?.mediaCommand) return NextResponse.json({ command: null });

  const parts = u.mediaCommand.split(":");
  const action = parts[0];
  // volume:value:ts or seek:value:ts have 3 parts; simple commands have 2
  const hasValue = (action === "volume" || action === "seek") && parts.length >= 3;
  const value = hasValue ? Number(parts[1]) : undefined;
  const ts = hasValue ? parts[2] : parts[1];
  const age = Date.now() - Number(ts);

  if (age > 10000) return NextResponse.json({ command: null });

  await prisma.user.update({
    where: { id: user.id },
    data: { mediaCommand: null },
  });

  return NextResponse.json({ command: action, ...(value !== undefined && { value }) });
}
