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
    select: { id: true, name: true, lyrics: true, syncedLyrics: true, geniusUrl: true, geniusId: true, artist: { select: { name: true } } },
  });

  if (!track) {
    return NextResponse.json({ lyrics: null, syncedLyrics: null, geniusId: null });
  }

  // Return cached if we have both
  if (track.lyrics && track.syncedLyrics) {
    return NextResponse.json(
      { lyrics: track.lyrics, syncedLyrics: track.syncedLyrics, geniusId: track.geniusId },
      { headers: { "Cache-Control": "private, max-age=86400" } }
    );
  }

  let plainLyrics = track.lyrics;
  let syncedLyrics = track.syncedLyrics;

  // Always try LRCLIB for synced lyrics (even if we have plain lyrics from Genius)
  if (!syncedLyrics) {
    const lrcLib = await getLrcLibLyrics(track.name, track.artist.name);
    if (lrcLib.synced) {
      syncedLyrics = lrcLib.synced;
      await prisma.track.update({ where: { id: track.id }, data: { syncedLyrics: lrcLib.synced } }).catch(() => {});
    }
    if (!plainLyrics && lrcLib.plain) {
      plainLyrics = lrcLib.plain;
      await prisma.track.update({ where: { id: track.id }, data: { lyrics: lrcLib.plain } }).catch(() => {});
    }
  }

  // Try Genius for plain lyrics
  if (!plainLyrics) {
    let geniusUrl = track.geniusUrl;
    if (!geniusUrl) {
      const search = await searchGenius(track.name, track.artist.name);
      if (search.url) {
        geniusUrl = search.url;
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
      if (genius) {
        plainLyrics = genius;
        await prisma.track.update({ where: { id: track.id }, data: { lyrics: genius } }).catch(() => {});
      }
    }
  }

  // Fallback: Google for plain lyrics
  if (!plainLyrics) {
    const google = await getGoogleLyrics(track.name, track.artist.name);
    if (google) {
      plainLyrics = google;
      await prisma.track.update({ where: { id: track.id }, data: { lyrics: google } }).catch(() => {});
    }
  }

  // Re-read geniusId in case it was set during this request
  const updated = await prisma.track.findUnique({ where: { slug }, select: { geniusId: true } });
  return NextResponse.json({ lyrics: plainLyrics, syncedLyrics, geniusId: updated?.geniusId ?? track.geniusId });
}
