import { NextResponse } from "next/server";
import { getGeniusSong, getGeniusSongAnnotations } from "@/lib/music-services";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const songId = parseInt(id, 10);
  if (isNaN(songId)) {
    return NextResponse.json({ error: "Invalid song ID" }, { status: 400 });
  }

  const [song, annotations] = await Promise.all([
    getGeniusSong(songId),
    getGeniusSongAnnotations(songId),
  ]);

  if (!song) {
    return NextResponse.json({ error: "Song not found" }, { status: 404 });
  }

  return NextResponse.json({ song, annotations });
}
