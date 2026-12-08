import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getDeezerAlbum, getMusicBrainzReleaseCredits, makeArtistSlug, makeTrackSlug, searchDeezer } from "@/lib/music-services";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const trackSelect = {
    id: true, name: true, slug: true, image: true, durationMs: true, previewUrl: true,
    artist: { select: { name: true, slug: true } },
    trackArtists: { select: { role: true, artist: { select: { name: true, slug: true } } }, orderBy: { id: "asc" as const } },
  };

  let album = await prisma.album.findUnique({
    where: { slug },
    include: {
      artist: { select: { id: true, name: true, slug: true, image: true } },
      tracks: { select: trackSelect, orderBy: { id: "asc" } },
    },
  });

  if (!album) {
    return NextResponse.json({ error: "Album not found" }, { status: 404 });
  }

  // Backfill Spotify search URL if missing
  if (!album.spotifyUrl) {
    const spotifyUrl = `https://open.spotify.com/search/${encodeURIComponent(`${album.name} ${album.artist.name}`)}`;
    await prisma.album.update({ where: { id: album.id }, data: { spotifyUrl } }).catch(() => {});
    (album as typeof album & { spotifyUrl: string }).spotifyUrl = spotifyUrl;
  }

  // Backfill trackArtists for existing tracks that don't have any
  const needsArtistBackfill = album.tracks.length > 0 && album.tracks.some((t) => t.trackArtists.length === 0);
  if (needsArtistBackfill) {
    let deezerId = album.deezerIdExt ? parseInt(album.deezerIdExt) : null;
    if (!deezerId) {
      const search = await searchDeezer(album.name, album.artist.name);
      if (search.albumId) deezerId = search.albumId;
    }
    if (deezerId) {
      const deezerAlbum = await getDeezerAlbum(deezerId);
      if (deezerAlbum) {
        for (const dt of deezerAlbum.tracks) {
          let dbTrack = await prisma.track.findFirst({
            where: { albumId: album.id, deezerIdExt: String(dt.id) },
            select: { id: true, deezerIdExt: true, trackArtists: { select: { id: true }, take: 1 } },
          });
          if (!dbTrack) {
            const baseName = dt.title.replace(/\s*[\(\[].*?[\)\]]\s*/g, "").trim();
            dbTrack = await prisma.track.findFirst({
              where: { albumId: album.id, OR: [
                { name: { equals: dt.title, mode: "insensitive" } },
                { name: { equals: baseName, mode: "insensitive" } },
                { name: { startsWith: baseName, mode: "insensitive" } },
              ] },
              select: { id: true, deezerIdExt: true, trackArtists: { select: { id: true }, take: 1 } },
            });
            if (dbTrack && !dbTrack.deezerIdExt) {
              await prisma.track.update({ where: { id: dbTrack.id }, data: { deezerIdExt: String(dt.id) } }).catch(() => {});
            }
          }
          if (!dbTrack || dbTrack.trackArtists.length > 0) continue;
          for (let i = 0; i < dt.artists.length; i++) {
            const a = dt.artists[i];
            const artistSlug = makeArtistSlug(a.name);
            const artistRecord = await prisma.artist.upsert({
              where: { slug: artistSlug },
              update: {},
              create: { name: a.name, slug: artistSlug, deezerIdExt: String(a.id) },
            }).catch(() => null);
            if (artistRecord) {
              await prisma.trackArtist.upsert({
                where: { trackId_artistId: { trackId: dbTrack.id, artistId: artistRecord.id } },
                update: {},
                create: { trackId: dbTrack.id, artistId: artistRecord.id, role: i === 0 ? "primary" : "featured" },
              }).catch(() => {});
            }
          }
        }
        // Re-fetch with backfilled data
        album = await prisma.album.findUnique({
          where: { slug },
          include: {
            artist: { select: { id: true, name: true, slug: true, image: true } },
            tracks: { select: trackSelect, orderBy: { id: "asc" } },
          },
        });
        if (!album) return NextResponse.json({ error: "Album not found" }, { status: 404 });
      }
    }
  }

  // Fallback: parse "feat./with" from track names for tracks missing featured artists
  const stillNeedsArtists = album.tracks.filter((t) => {
    const hasFeatured = t.trackArtists.some((ta) => ta.role === "featured");
    return !hasFeatured;
  });
  if (stillNeedsArtists.length > 0) {
    const featPattern = /(?:[\(\[]\s*)?(?:feat\.?|ft\.?|featuring|with)\s+(.+?)(?:[\)\]]|$)/i;
    let didBackfill = false;
    for (const t of stillNeedsArtists) {
      const match = t.name.match(featPattern);
      if (!match) continue;
      const featNames = match[1].split(/\s*[,&]\s*/);
      // Add the album artist as primary if no trackArtists exist
      const albumArtistSlug = album.artist.slug;
      const albumArtistRecord = await prisma.artist.findUnique({ where: { slug: albumArtistSlug } });
      if (albumArtistRecord) {
        await prisma.trackArtist.upsert({
          where: { trackId_artistId: { trackId: t.id, artistId: albumArtistRecord.id } },
          update: {},
          create: { trackId: t.id, artistId: albumArtistRecord.id, role: "primary" },
        }).catch(() => {});
      }
      for (const featName of featNames) {
        const trimmed = featName.trim();
        if (!trimmed) continue;
        const featSlug = makeArtistSlug(trimmed);
        const featArtist = await prisma.artist.upsert({
          where: { slug: featSlug },
          update: {},
          create: { name: trimmed, slug: featSlug },
        }).catch(() => null);
        if (featArtist) {
          await prisma.trackArtist.upsert({
            where: { trackId_artistId: { trackId: t.id, artistId: featArtist.id } },
            update: {},
            create: { trackId: t.id, artistId: featArtist.id, role: "featured" },
          }).catch(() => {});
          didBackfill = true;
        }
      }
    }
    if (didBackfill) {
      album = await prisma.album.findUnique({
        where: { slug },
        include: {
          artist: { select: { id: true, name: true, slug: true, image: true } },
          tracks: { select: trackSelect, orderBy: { id: "asc" } },
        },
      });
      if (!album) return NextResponse.json({ error: "Album not found" }, { status: 404 });
    }
  }

  // MusicBrainz fallback: fetch featured artists for tracks that only have a primary artist
  const onlyPrimary = album.tracks.filter((t) => t.trackArtists.length <= 1);
  if (onlyPrimary.length > 0 && album.tracks.length > 0) {
    const mbCredits = await getMusicBrainzReleaseCredits(album.name, album.artist.name, album.mbid);
    if (mbCredits.length > 0) {
      let didBackfill = false;
      for (const mc of mbCredits) {
        const baseName = mc.title.replace(/\s*[\(\[].*?[\)\]]\s*/g, "").trim();
        const dbTrack = onlyPrimary.find(
          (t) => t.name.toLowerCase() === mc.title.toLowerCase() || t.name.toLowerCase() === baseName.toLowerCase()
        );
        if (!dbTrack) continue;
        const featArtists = mc.artists.filter((_, i) => i > 0);
        for (const fa of featArtists) {
          const featSlug = makeArtistSlug(fa.name);
          const featArtist = await prisma.artist.upsert({
            where: { slug: featSlug },
            update: {},
            create: { name: fa.name, slug: featSlug },
          }).catch(() => null);
          if (featArtist) {
            await prisma.trackArtist.upsert({
              where: { trackId_artistId: { trackId: dbTrack.id, artistId: featArtist.id } },
              update: {},
              create: { trackId: dbTrack.id, artistId: featArtist.id, role: "featured" },
            }).catch(() => {});
            didBackfill = true;
          }
        }
      }
      if (didBackfill) {
        album = await prisma.album.findUnique({
          where: { slug },
          include: {
            artist: { select: { id: true, name: true, slug: true, image: true } },
            tracks: { select: trackSelect, orderBy: { id: "asc" } },
          },
        });
        if (!album) return NextResponse.json({ error: "Album not found" }, { status: 404 });
      }
    }
  }

  // If album has no tracks, try to populate from Deezer
  if (album.tracks.length === 0) {
    let deezerId = album.deezerIdExt ? parseInt(album.deezerIdExt) : null;

    // If no Deezer ID, try to find one
    if (!deezerId) {
      const search = await searchDeezer(album.name, album.artist.name);
      if (search.albumId) {
        deezerId = search.albumId;
        await prisma.album.update({
          where: { id: album.id },
          data: {
            deezerIdExt: String(search.albumId),
            deezerUrl: search.albumLink,
          },
        }).catch(() => {});
      }
    }

    if (deezerId) {
      const deezerAlbum = await getDeezerAlbum(deezerId);
      if (deezerAlbum && deezerAlbum.tracks.length > 0) {
        // Update album metadata if missing
        const albumUpdate: Record<string, string | number> = {};
        if (!album.image && deezerAlbum.cover) albumUpdate.image = deezerAlbum.cover;
        if (!album.releaseDate && deezerAlbum.releaseDate) albumUpdate.releaseDate = deezerAlbum.releaseDate;
        if (album.totalTracks === 0) albumUpdate.totalTracks = deezerAlbum.nbTracks;
        if (Object.keys(albumUpdate).length > 0) {
          await prisma.album.update({ where: { id: album.id }, data: albumUpdate }).catch(() => {});
        }

        // Create tracks in DB with per-track artists
        for (const dt of deezerAlbum.tracks) {
          const primaryArtist = dt.artists[0];
          const primaryArtistName = primaryArtist?.name ?? album.artist.name;
          const trackSlug = makeTrackSlug(dt.title, primaryArtistName);

          // Find or create the primary artist for this track
          let primaryArtistId = album.artist.id;
          if (primaryArtist && primaryArtist.name.toLowerCase() !== album.artist.name.toLowerCase()) {
            const artistSlug = makeArtistSlug(primaryArtist.name);
            const artist = await prisma.artist.upsert({
              where: { slug: artistSlug },
              update: {},
              create: { name: primaryArtist.name, slug: artistSlug, deezerIdExt: String(primaryArtist.id) },
            }).catch(() => null);
            if (artist) primaryArtistId = artist.id;
          }

          const track = await prisma.track.upsert({
            where: { slug: trackSlug },
            update: {},
            create: {
              name: dt.title,
              slug: trackSlug,
              artistId: primaryArtistId,
              albumId: album.id,
              image: deezerAlbum.cover,
              durationMs: dt.duration * 1000,
              previewUrl: dt.preview || null,
              deezerIdExt: String(dt.id),
            },
          }).catch(() => null);

          // Create TrackArtist entries for all artists on this track
          if (track) {
            for (let i = 0; i < dt.artists.length; i++) {
              const a = dt.artists[i];
              const artistSlug = makeArtistSlug(a.name);
              const artistRecord = await prisma.artist.upsert({
                where: { slug: artistSlug },
                update: {},
                create: { name: a.name, slug: artistSlug, deezerIdExt: String(a.id) },
              }).catch(() => null);
              if (artistRecord) {
                await prisma.trackArtist.upsert({
                  where: { trackId_artistId: { trackId: track.id, artistId: artistRecord.id } },
                  update: {},
                  create: { trackId: track.id, artistId: artistRecord.id, role: i === 0 ? "primary" : "featured" },
                }).catch(() => {});
              }
            }
          }
        }

        // Re-fetch with populated tracks
        album = await prisma.album.findUnique({
          where: { slug },
          include: {
            artist: { select: { id: true, name: true, slug: true, image: true } },
            tracks: { select: trackSelect, orderBy: { id: "asc" } },
          },
        });
        if (!album) {
          return NextResponse.json({ error: "Album not found" }, { status: 404 });
        }
      }
    }
  }

  // Fallback for singles with no tracks: find or create a track matching the album name
  if (album.tracks.length === 0 && album.totalTracks <= 2) {
    const trackSlug = makeTrackSlug(album.name, album.artist.name);
    let track = await prisma.track.findUnique({ where: { slug: trackSlug } });
    if (track) {
      if (!track.albumId) {
        await prisma.track.update({ where: { id: track.id }, data: { albumId: album.id } }).catch(() => {});
      }
    } else {
      track = await prisma.track.create({
        data: {
          name: album.name,
          slug: trackSlug,
          artistId: album.artist.id,
          albumId: album.id,
          image: album.image,
          durationMs: 0,
        },
      }).catch(() => null);
    }
    if (track) {
      album = await prisma.album.findUnique({
        where: { slug },
        include: {
          artist: { select: { id: true, name: true, slug: true, image: true } },
          tracks: { select: trackSelect, orderBy: { id: "asc" } },
        },
      });
      if (!album) return NextResponse.json({ error: "Album not found" }, { status: 404 });
    }
  }

  // Backfill album image from track image if missing
  if (!album.image) {
    const trackImage = album.tracks.find((t) => t.image)?.image ?? null;
    if (trackImage) {
      await prisma.album.update({ where: { id: album.id }, data: { image: trackImage } }).catch(() => {});
      (album as typeof album & { image: string }).image = trackImage;
    }
  }

  return NextResponse.json({ album });
}
