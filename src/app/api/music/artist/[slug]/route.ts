import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const artist = await prisma.artist.findUnique({
    where: { slug },
    include: {
      albums: {
        select: { id: true, name: true, slug: true, image: true, releaseDate: true, albumType: true, totalTracks: true },
        orderBy: { releaseDate: "desc" },
      },
      tracks: {
        select: { id: true, name: true, slug: true, image: true, durationMs: true, previewUrl: true },
        take: 20,
      },
    },
  });

  if (!artist) {
    return NextResponse.json({ error: "Artist not found" }, { status: 404 });
  }

  return NextResponse.json({ artist });
}
