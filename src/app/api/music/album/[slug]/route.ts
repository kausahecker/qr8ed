import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const album = await prisma.album.findUnique({
    where: { slug },
    include: {
      artist: { select: { id: true, name: true, slug: true, image: true } },
      tracks: {
        select: { id: true, name: true, slug: true, image: true, durationMs: true, previewUrl: true },
        orderBy: { id: "asc" },
      },
    },
  });

  if (!album) {
    return NextResponse.json({ error: "Album not found" }, { status: 404 });
  }

  return NextResponse.json({ album });
}
