import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

// POST: send a media control command (stored for desktop to pick up)
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const action = body?.action;
  if (!action || !["play", "pause", "playpause", "next", "prev"].includes(action)) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { mediaCommand: `${action}:${Date.now()}` },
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

  const [action, ts] = u.mediaCommand.split(":");
  const age = Date.now() - Number(ts);

  // Expire after 10 seconds
  if (age > 10000) return NextResponse.json({ command: null });

  // Clear the command
  await prisma.user.update({
    where: { id: user.id },
    data: { mediaCommand: null },
  });

  return NextResponse.json({ command: action });
}
