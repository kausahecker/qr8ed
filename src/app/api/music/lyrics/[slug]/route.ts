import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getGeniusLyrics, searchGenius, getLrcLibLyrics, getGoogleLyrics } from "@/lib/music-services";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const track = await prisma.track.findUnique({
    where: { slug },
    select: { name: true, geniusUrl: true, geniusId: true, artist: { select: { name: true } } },
  });

  if (!track) {
    return NextResponse.json({ lyrics: null });
  }

  // Try Genius first (primary source)
  let geniusUrl = track.geniusUrl;
  if (!geniusUrl) {
    const search = await searchGenius(track.name, track.artist.name);
    if (search.url) {
      geniusUrl = search.url;
      // Save for next time
      await prisma.track.update({
        where: { slug },
        data: {
          geniusUrl: search.url,
          ...(search.id ? { geniusId: String(search.id) } : {}),
        },
      }).catch(() => {});
    }
  }
  if (geniusUrl) {
    const genius = await getGeniusLyrics(geniusUrl);
    if (genius) return NextResponse.json({ lyrics: genius });
  }

  // Fallback: LRCLIB
  const lrcLib = await getLrcLibLyrics(track.name, track.artist.name);
  if (lrcLib) return NextResponse.json({ lyrics: lrcLib });

  // Fallback: Google
  const google = await getGoogleLyrics(track.name, track.artist.name);
  return NextResponse.json({ lyrics: google });
}
