import { NextRequest, NextResponse } from "next/server";
import { fetchItunesArt } from "@/lib/spotify-public";
import { searchDeezer } from "@/lib/music-services";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const track = searchParams.get("track");
  const artist = searchParams.get("artist");

  if (!track || !artist) {
    return NextResponse.json({ image: null });
  }

  let image = await fetchItunesArt(track, artist);
  if (!image) {
    const deezer = await searchDeezer(track, artist);
    if (deezer.releaseCover) image = deezer.releaseCover;
  }

  return NextResponse.json({ image });
}
