import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const track = await prisma.track.findUnique({
    where: { slug },
    select: { id: true, waveform: true, snippetUrl: true },
  });
  if (!track) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ waveform: track.waveform, snippetUrl: track.snippetUrl });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug } = await params;
  const { waveform } = await req.json();

  if (!Array.isArray(waveform) || waveform.length === 0) {
    return NextResponse.json({ error: "Invalid waveform data" }, { status: 400 });
  }

  const track = await prisma.track.findUnique({ where: { slug }, select: { id: true, waveform: true } });
  if (!track) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (track.waveform.length > 0) {
    return NextResponse.json({ waveform: track.waveform });
  }

  const updated = await prisma.track.update({
    where: { slug },
    data: { waveform },
    select: { waveform: true },
  });

  return NextResponse.json({ waveform: updated.waveform });
}
