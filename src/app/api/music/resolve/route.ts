import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  enrichTrack,
  makeTrackSlug,
  makeArtistSlug,
  makeAlbumSlug,
  extractPrimaryArtist,
  isLikelyNonMusic,
  normalizeArtistName,
} from "@/lib/music-services";

export async function GET(request: NextRequest) {
  const track = request.nextUrl.searchParams.get("track");
  const artist = request.nextUrl.searchParams.get("artist");
  const album = request.nextUrl.searchParams.get("album");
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

  if (type === "album" && album && artist) {
    const albumPrimaryArtist = extractPrimaryArtist(artist);
    const slug = makeAlbumSlug(album, albumPrimaryArtist);
    const artistSlug = makeArtistSlug(albumPrimaryArtist);
    let existingAlbum = await prisma.album.findUnique({ where: { slug } });
    if (!existingAlbum) {
      let artistRecord = await prisma.artist.findUnique({ where: { slug: artistSlug } });
      if (!artistRecord) {
        artistRecord = await prisma.artist.create({ data: { name: normalizeArtistName(albumPrimaryArtist), slug: artistSlug } });
      }
      existingAlbum = await prisma.album.create({
        data: { name: album, slug, artistId: artistRecord.id, ...(spotifyId ? { spotifyId } : {}) },
      });
    } else if (spotifyId && !existingAlbum.spotifyId) {
      await prisma.album.update({ where: { id: existingAlbum.id }, data: { spotifyId } }).catch(() => {});
    }
    return NextResponse.json({ slug, type: "album" });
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

    let albumRecord = null;
    if (album) {
      const albumSlug = makeAlbumSlug(album, artist);
      albumRecord = await prisma.album.findUnique({ where: { slug: albumSlug } });
      if (!albumRecord) {
        albumRecord = await prisma.album.create({
          data: { name: album, slug: albumSlug, artistId: artistRecord.id },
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
        albumId: albumRecord?.id ?? null,
        image: enriched.image,
        durationMs: enriched.durationMs ?? 0,
        previewUrl: enriched.previewUrl,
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

    // Backfill album external IDs
    if (albumRecord) {
      const updateData: Record<string, string> = {};
      if (!albumRecord.spotifyId && enriched.spotifyAlbumId) updateData.spotifyId = enriched.spotifyAlbumId;
      if (!albumRecord.spotifyUrl && enriched.spotifyAlbumUrl) updateData.spotifyUrl = enriched.spotifyAlbumUrl;
      if (!albumRecord.deezerIdExt && enriched.deezerAlbumId) updateData.deezerIdExt = enriched.deezerAlbumId;
      if (!albumRecord.itunesId && enriched.itunesAlbumId) updateData.itunesId = enriched.itunesAlbumId;
      if (!albumRecord.deezerUrl && enriched.deezerAlbumUrl) updateData.deezerUrl = enriched.deezerAlbumUrl;
      if (!albumRecord.itunesUrl && enriched.itunesAlbumUrl) updateData.itunesUrl = enriched.itunesAlbumUrl;
      if (!albumRecord.image && enriched.image) updateData.image = enriched.image;
      if (Object.keys(updateData).length > 0) {
        await prisma.album.update({ where: { id: albumRecord.id }, data: updateData }).catch(() => {});
      }
    }
  }

  return NextResponse.json({ slug, type: "track" });
}
