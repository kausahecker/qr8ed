import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  enrichTrack,
  makeTrackSlug,
  makeArtistSlug,
  makeReleaseSlug,
  extractPrimaryArtist,
  isLikelyNonMusic,
  normalizeArtistName,
} from "@/lib/music-services";

export async function GET(request: NextRequest) {
  const track = request.nextUrl.searchParams.get("track");
  const artist = request.nextUrl.searchParams.get("artist");
  const release = request.nextUrl.searchParams.get("release") || request.nextUrl.searchParams.get("album");
  const spotifyId = request.nextUrl.searchParams.get("spotifyId");
  const type = request.nextUrl.searchParams.get("type") ?? "track";

  if (type === "artist" && artist) {
    const primaryName = extractPrimaryArtist(artist);
    const wasSplit = primaryName !== artist;
    const safeSpotifyId = wasSplit ? null : spotifyId;
    const slug = makeArtistSlug(primaryName);
    let existing = await prisma.artist.findUnique({ where: { slug } });
    if (!existing) {
      existing = await prisma.artist.create({
        data: { name: normalizeArtistName(primaryName), slug, ...(safeSpotifyId ? { spotifyId: safeSpotifyId } : {}) },
      });
    } else if (safeSpotifyId && !existing.spotifyId) {
      await prisma.artist.update({ where: { id: existing.id }, data: { spotifyId: safeSpotifyId } }).catch(() => {});
    }
    return NextResponse.json({ slug, type: "artist" });
  }

  if (type === "release" && release && artist) {
    const releasePrimaryArtist = extractPrimaryArtist(artist);
    const slug = makeReleaseSlug(release, releasePrimaryArtist);
    const artistSlug = makeArtistSlug(releasePrimaryArtist);
    let existingRelease = await prisma.release.findUnique({ where: { slug } });
    if (!existingRelease) {
      let artistRecord = await prisma.artist.findUnique({ where: { slug: artistSlug } });
      if (!artistRecord) {
        artistRecord = await prisma.artist.create({ data: { name: normalizeArtistName(releasePrimaryArtist), slug: artistSlug } });
      }
      existingRelease = await prisma.release.create({
        data: { name: release, slug, artistId: artistRecord.id, ...(spotifyId ? { spotifyId } : {}) },
      });
    } else if (spotifyId && !existingRelease.spotifyId) {
      await prisma.release.update({ where: { id: existingRelease.id }, data: { spotifyId } }).catch(() => {});
    }
    return NextResponse.json({ slug, type: "release" });
  }

  if (!track || !artist) {
    return NextResponse.json({ error: "track and artist are required" }, { status: 400 });
  }

  if (isLikelyNonMusic(track, artist)) {
    return NextResponse.json({ error: "non_music_content" }, { status: 422 });
  }

  const primaryArtistName = extractPrimaryArtist(artist);
  const slug = makeTrackSlug(track, primaryArtistName);
  let existingTrack = await prisma.track.findUnique({ where: { slug } });

  if (!existingTrack) {
    const artistSlug = makeArtistSlug(primaryArtistName);
    let artistRecord = await prisma.artist.findUnique({ where: { slug: artistSlug } });
    if (!artistRecord) {
      artistRecord = await prisma.artist.create({ data: { name: normalizeArtistName(primaryArtistName), slug: artistSlug } });
    }

    let releaseRecord = null;
    if (release) {
      const releaseSlug = makeReleaseSlug(release, artist);
      releaseRecord = await prisma.release.findUnique({ where: { slug: releaseSlug } });
      if (!releaseRecord) {
        releaseRecord = await prisma.release.create({
          data: { name: release, slug: releaseSlug, artistId: artistRecord.id },
        });
      }
    }

    const enriched = await enrichTrack(track, artist);

    if (!enriched.spotifyId && !enriched.itunesId && !enriched.deezerIdExt && !enriched.geniusId) {
      return NextResponse.json({ error: "unverified_content", detail: "No music service recognizes this track" }, { status: 422 });
    }

    existingTrack = await prisma.track.upsert({
      where: { slug },
      update: {},
      create: {
        name: track,
        slug,
        artistId: artistRecord.id,
        releaseId: releaseRecord?.id ?? null,
        image: enriched.image,
        durationMs: enriched.durationMs ?? 0,
        snippetUrl: enriched.snippetUrl,
        spotifyId: enriched.spotifyId,
        spotifyUrl: enriched.spotifyUrl,
        itunesUrl: enriched.itunesUrl,
        deezerUrl: enriched.deezerUrl,
        deezerIdExt: enriched.deezerIdExt,
        itunesId: enriched.itunesId,
        geniusId: enriched.geniusId,
        geniusUrl: enriched.geniusUrl,
      },
    });

    // Backfill artist external IDs
    {
      const updateData: Record<string, string | string[]> = {};
      if (!artistRecord.spotifyId && enriched.spotifyArtistId) updateData.spotifyId = enriched.spotifyArtistId;
      if (!artistRecord.spotifyUrl && enriched.spotifyArtistUrl) updateData.spotifyUrl = enriched.spotifyArtistUrl;
      if (!artistRecord.deezerIdExt && enriched.deezerArtistId) updateData.deezerIdExt = enriched.deezerArtistId;
      if (!artistRecord.itunesId && enriched.itunesArtistId) updateData.itunesId = enriched.itunesArtistId;
      if (!artistRecord.deezerUrl && enriched.deezerArtistUrl) updateData.deezerUrl = enriched.deezerArtistUrl;
      if (!artistRecord.itunesUrl && enriched.itunesArtistUrl) updateData.itunesUrl = enriched.itunesArtistUrl;
      if (!artistRecord.geniusId && enriched.geniusArtistId) updateData.geniusId = enriched.geniusArtistId;
      if (!artistRecord.geniusUrl && enriched.geniusArtistUrl) updateData.geniusUrl = enriched.geniusArtistUrl;
      if (Object.keys(updateData).length > 0) {
        await prisma.artist.update({ where: { id: artistRecord.id }, data: updateData }).catch(() => {});
      }
    }

    // Create TrackArtist entries for all artists on the track
    const allArtistNames = artist.split(/\s*(?:&(?!\s*the\b)|,|\bfeat\.?\b|\bft\.?\b|\bfeaturing\b)\s*/i).map((n) => n.trim()).filter(Boolean);
    await prisma.trackArtist.upsert({
      where: { trackId_artistId: { trackId: existingTrack.id, artistId: artistRecord.id } },
      update: {},
      create: { trackId: existingTrack.id, artistId: artistRecord.id, role: "primary" },
    }).catch(() => {});
    for (const name of allArtistNames.slice(1)) {
      const featSlug = makeArtistSlug(name);
      let featArtist = await prisma.artist.findUnique({ where: { slug: featSlug } });
      if (!featArtist) {
        featArtist = await prisma.artist.create({ data: { name: normalizeArtistName(name), slug: featSlug } }).catch(() => null) as typeof featArtist;
      }
      if (featArtist) {
        await prisma.trackArtist.upsert({
          where: { trackId_artistId: { trackId: existingTrack.id, artistId: featArtist.id } },
          update: {},
          create: { trackId: existingTrack.id, artistId: featArtist.id, role: "featured" },
        }).catch(() => {});
      }
    }

    // Backfill release external IDs
    if (releaseRecord) {
      const updateData: Record<string, string> = {};
      if (!releaseRecord.spotifyId && enriched.spotifyReleaseId) updateData.spotifyId = enriched.spotifyReleaseId;
      if (!releaseRecord.spotifyUrl && enriched.spotifyReleaseUrl) updateData.spotifyUrl = enriched.spotifyReleaseUrl;
      if (!releaseRecord.deezerIdExt && enriched.deezerReleaseId) updateData.deezerIdExt = enriched.deezerReleaseId;
      if (!releaseRecord.itunesId && enriched.itunesReleaseId) updateData.itunesId = enriched.itunesReleaseId;
      if (!releaseRecord.deezerUrl && enriched.deezerReleaseUrl) updateData.deezerUrl = enriched.deezerReleaseUrl;
      if (!releaseRecord.itunesUrl && enriched.itunesReleaseUrl) updateData.itunesUrl = enriched.itunesReleaseUrl;
      if (!releaseRecord.image && enriched.image) updateData.image = enriched.image;
      if (Object.keys(updateData).length > 0) {
        await prisma.release.update({ where: { id: releaseRecord.id }, data: updateData }).catch(() => {});
      }
    }
  }

  return NextResponse.json({ slug, type: "track" });
}
