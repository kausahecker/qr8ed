import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const snippet = await prisma.snippet.findUnique({
    where: { id },
    include: { track: { include: { artist: true, release: true } } },
  });

  if (!snippet) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ snippet });
}
