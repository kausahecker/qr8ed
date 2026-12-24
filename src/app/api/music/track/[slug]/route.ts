import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  searchSpotifyTrack,
  enrichTrack,
  makeReleaseSlug,
  makeArtistSlug,
  makeTrackSlug,
} from "@/lib/music-services";

const trackInclude = {
  artist: { select: { id: true, name: true, slug: true, image: true, spotifyUrl: true, itunesUrl: true, deezerUrl: true } },
  release: { select: { id: true, name: true, slug: true, image: true, spotifyUrl: true, itunesUrl: true, deezerUrl: true } },
  trackArtists: { select: { role: true, artist: { select: { id: true, name: true, slug: true } } }, orderBy: { id: "asc" as const } },
};
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const url = new URL(request.url);
  const hintTrack = url.searchParams.get("track");
  const hintArtist = url.searchParams.get("artist");

  try {
    let track = await prisma.track.findUnique({
      where: { slug },
      include: trackInclude,
    });

    if (!track && hintTrack && hintArtist) {
      const correctSlug = makeTrackSlug(hintTrack, hintArtist);
      if (correctSlug !== slug) {
        // Look up with the correct slug first
        track = await prisma.track.findUnique({ where: { slug: correctSlug }, include: trackInclude });
      }
      if (!track) {
        track = await resolveTrackFromSlug(correctSlug, hintTrack, hintArtist);
      }
      if (track && track.slug !== slug) {
        return NextResponse.json({ track, redirect: `/track/${track.slug}?track=${encodeURIComponent(hintTrack)}&artist=${encodeURIComponent(hintArtist)}` });
      }
    } else if (track && hintTrack && hintArtist) {
      const nameMatch = track.name.toLowerCase().includes(hintTrack.toLowerCase())
        || hintTrack.toLowerCase().includes(track.name.toLowerCase());
      const artistMatch = track.artist.name.toLowerCase().includes(hintArtist.toLowerCase())
        || hintArtist.toLowerCase().includes(track.artist.name.toLowerCase());
      if (!nameMatch || !artistMatch) {
        const correctSlug = makeTrackSlug(hintTrack, hintArtist);
        track = await resolveTrackFromSlug(correctSlug, hintTrack, hintArtist);
        if (track && track.slug !== slug) {
          return NextResponse.json({ track, redirect: `/track/${track.slug}?track=${encodeURIComponent(hintTrack)}&artist=${encodeURIComponent(hintArtist)}` });
        }
      }
    }

    if (!track) {
      return NextResponse.json({ error: "Track not found" }, { status: 404 });
    }

    // Backfill missing sources
    const missingServices = !track.spotifyUrl || !track.itunesUrl || !track.deezerUrl || !track.geniusUrl;
    if (missingServices) {
      const enriched = await enrichTrack(track.name, track.artist.name);
      const updates: Record<string, string | number> = {};
      if (!track.spotifyId && enriched.spotifyId) { updates.spotifyId = enriched.spotifyId; }
      if (!track.spotifyUrl && enriched.spotifyUrl) { updates.spotifyUrl = enriched.spotifyUrl; }
      if (!track.itunesUrl && enriched.itunesUrl) { updates.itunesUrl = enriched.itunesUrl; }
      if (!track.deezerUrl && enriched.deezerUrl) { updates.deezerUrl = enriched.deezerUrl; }
      if (!track.geniusUrl && enriched.geniusUrl) { updates.geniusUrl = enriched.geniusUrl; }
      if (!track.geniusId && enriched.geniusId) { updates.geniusId = enriched.geniusId; }
      if (!track.deezerIdExt && enriched.deezerIdExt) { updates.deezerIdExt = enriched.deezerIdExt; }
      if (!track.itunesId && enriched.itunesId) { updates.itunesId = enriched.itunesId; }
      if (!track.previewUrl && enriched.previewUrl) { updates.previewUrl = enriched.previewUrl; }
      if (!track.image && enriched.image) { updates.image = enriched.image; }
      if (Object.keys(updates).length > 0) {
        await prisma.track.update({ where: { id: track.id }, data: updates }).catch(() => {});
        Object.assign(track, updates);
      }
    }

    // Backfill trackArtists if missing
    if (track.trackArtists.length === 0) {
      await prisma.trackArtist.upsert({
        where: { trackId_artistId: { trackId: track.id, artistId: track.artist.id } },
        update: {},
        create: { trackId: track.id, artistId: track.artist.id, role: "primary" },
      }).catch(() => {});
      track = await prisma.track.findUnique({ where: { slug }, include: trackInclude }) ?? track;
    }

    return NextResponse.json({ track });
  } catch (e) {
    console.error("Track route error:", e);
    return NextResponse.json({ error: "Internal error", detail: String(e) }, { status: 500 });
  }
}

async function resolveTrackFromSlug(correctSlug: string, hintTrack?: string | null, hintArtist?: string | null) {
  const slug = correctSlug;
  const query = hintTrack && hintArtist
    ? `${hintTrack} ${hintArtist}`
    : slug.replace(/-/g, " ");

  const sp = await searchSpotifyTrack(
    hintTrack ?? slug.replace(/-/g, " "),
    hintArtist ?? "",
  );
  if (!sp.id || !sp.artists.length) return null;

  const primaryArtist = sp.artists[0];
  const artistSlug = makeArtistSlug(primaryArtist.name);

  const trackName = sp.name ?? query;

  // Enrich from ALL sources using the real names Spotify identified
  const enriched = await enrichTrack(trackName, primaryArtist.name);

  let artist = await prisma.artist.findUnique({ where: { slug: artistSlug } });
  if (!artist) {
    artist = await prisma.artist.create({
      data: {
        name: primaryArtist.name,
        slug: artistSlug,
        spotifyId: primaryArtist.id,
        spotifyUrl: primaryArtist.url,
        image: sp.artistImage ?? enriched.image,
      },
    }).catch(() => null);
    if (!artist) {
      artist = await prisma.artist.findUnique({ where: { slug: artistSlug } });
    }
  }
  if (!artist) return null;

  let releaseId: string | null = null;
  if (sp.releaseName) {
    const releaseSlug = makeReleaseSlug(sp.releaseName, primaryArtist.name);
    let releaseRecord = await prisma.release.findUnique({ where: { slug: releaseSlug } });
    if (!releaseRecord) {
      releaseRecord = await prisma.release.create({
        data: {
          name: sp.releaseName!,
          slug: releaseSlug,
          artistId: artist.id,
          image: sp.releaseImage ?? enriched.image,
          releaseDate: sp.releaseDate,
          totalTracks: sp.releaseTotalTracks ?? 0,
          spotifyId: sp.releaseId,
          spotifyUrl: sp.releaseUrl,
        },
      }).catch(() => null);
      if (!releaseRecord) {
        releaseRecord = await prisma.release.findUnique({ where: { slug: releaseSlug } });
      }
    }
    releaseId = releaseRecord?.id ?? null;
  }

  const existingTrack = await prisma.track.findUnique({ where: { slug } });
  if (existingTrack) {
    await prisma.track.update({
      where: { slug },
      data: {
        name: trackName,
        artistId: artist.id,
        releaseId,
        spotifyId: sp.id,
        spotifyUrl: sp.url,
        image: enriched.image ?? existingTrack.image,
        durationMs: sp.durationMs ?? enriched.durationMs ?? existingTrack.durationMs,
        previewUrl: enriched.previewUrl ?? existingTrack.previewUrl,
        itunesUrl: enriched.itunesUrl,
        deezerUrl: enriched.deezerUrl,
        deezerIdExt: enriched.deezerIdExt,
        itunesId: enriched.itunesId,
        geniusId: enriched.geniusId,
        geniusUrl: enriched.geniusUrl,
      },
    }).catch((e) => console.error("Track update error:", e));
  } else {
    await prisma.track.create({
      data: {
        name: trackName,
        slug,
        artistId: artist.id,
        releaseId,
        image: enriched.image,
        durationMs: sp.durationMs ?? enriched.durationMs ?? undefined,
        previewUrl: enriched.previewUrl,
        spotifyId: sp.id,
        spotifyUrl: sp.url,
        itunesUrl: enriched.itunesUrl,
        deezerUrl: enriched.deezerUrl,
        deezerIdExt: enriched.deezerIdExt,
        itunesId: enriched.itunesId,
        geniusId: enriched.geniusId,
        geniusUrl: enriched.geniusUrl,
      },
    }).catch((e) => console.error("Track create error:", e));
  }

  // Create TrackArtist entries for all Spotify artists
  const trackRecord = await prisma.track.findUnique({ where: { slug }, select: { id: true } });
  if (trackRecord) {
    await prisma.trackArtist.upsert({
      where: { trackId_artistId: { trackId: trackRecord.id, artistId: artist.id } },
      update: {},
      create: { trackId: trackRecord.id, artistId: artist.id, role: "primary" },
    }).catch(() => {});
    for (const spArtist of sp.artists.slice(1)) {
      const featSlug = makeArtistSlug(spArtist.name);
      let featArtistRecord = await prisma.artist.findUnique({ where: { slug: featSlug } });
      if (!featArtistRecord) {
        featArtistRecord = await prisma.artist.create({
          data: { name: spArtist.name, slug: featSlug, spotifyId: spArtist.id, spotifyUrl: spArtist.url },
        }).catch(() => null) as typeof featArtistRecord;
        if (!featArtistRecord) featArtistRecord = await prisma.artist.findUnique({ where: { slug: featSlug } });
      }
      if (featArtistRecord) {
        await prisma.trackArtist.upsert({
          where: { trackId_artistId: { trackId: trackRecord.id, artistId: featArtistRecord.id } },
          update: {},
          create: { trackId: trackRecord.id, artistId: featArtistRecord.id, role: "featured" },
        }).catch(() => {});
      }
    }
  }

  return prisma.track.findUnique({
    where: { slug },
    include: trackInclude,
  });
}
