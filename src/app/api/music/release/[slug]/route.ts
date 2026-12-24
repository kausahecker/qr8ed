import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  searchSpotifyAlbum,
  getSpotifyAlbum,
  getDeezerAlbum,
  searchItunesAlbum,
  getItunesAlbumTracks,
  searchGeniusAlbum,
  getGeniusAlbumTracks,
  makeArtistSlug,
  makeAlbumSlug,
  makeTrackSlug,
  searchDeezer,
  searchItunes,
} from "@/lib/music-services";

const trackSelect = {
  id: true, name: true, slug: true, image: true, durationMs: true, previewUrl: true, spotifyId: true,
  artist: { select: { name: true, slug: true } },
  trackArtists: { select: { role: true, artist: { select: { name: true, slug: true } } }, orderBy: { id: "asc" as const } },
};

const albumInclude = {
  artist: { select: { id: true, name: true, slug: true, image: true } },
  tracks: { select: trackSelect, orderBy: { id: "asc" as const } },
} as const;

function refetchAlbum(slug: string) {
  return prisma.album.findUnique({ where: { slug }, include: albumInclude });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  let album = await refetchAlbum(slug);

  if (!album) {
    album = await resolveAlbumFromSlug(slug);
  }

  if (!album) {
    return NextResponse.json({ error: "Album not found" }, { status: 404 });
  }

  // --- 1. Spotify lookup (primary source) ---
  if (!album.spotifyId) {
    const spotify = await searchSpotifyAlbum(album.name, album.artist.name);
    if (spotify.id) {
      const updates: Record<string, string | number> = {
        spotifyId: spotify.id,
        spotifyUrl: spotify.url!,
      };
      if (spotify.image && !album.image) updates.image = spotify.image;
      if (spotify.releaseDate && !album.releaseDate) updates.releaseDate = spotify.releaseDate;
      if (spotify.totalTracks && album.totalTracks === 0) updates.totalTracks = spotify.totalTracks;
      if (spotify.albumType) updates.albumType = spotify.albumType;
      await prisma.album.update({ where: { id: album.id }, data: updates }).catch(() => {});
      Object.assign(album, updates);
    }
  }

  // --- 2. Backfill missing sources and images (iTunes > Genius for images) ---
  if (!album.itunesUrl || !album.deezerUrl || !album.image) {
    const [itunesAlbum, deezerSearch] = await Promise.all([
      (!album.itunesUrl || !album.itunesId || !album.image) ? searchItunesAlbum(album.name, album.artist.name) : Promise.resolve({ artworkUrl: null, collectionViewUrl: null, collectionId: null, artistId: null, artistViewUrl: null, releaseDate: null, trackCount: null, collectionType: null }),
      !album.deezerUrl ? searchDeezer(album.name, album.artist.name) : Promise.resolve({ id: null, previewUrl: null, artistId: null, albumId: null, albumCover: null, link: null, artistLink: null, albumLink: null }),
    ]);
    const albumUpdates: Record<string, string | number> = {};
    if (!album.image && itunesAlbum.artworkUrl) albumUpdates.image = itunesAlbum.artworkUrl;
    if (!album.itunesUrl && itunesAlbum.collectionViewUrl) albumUpdates.itunesUrl = itunesAlbum.collectionViewUrl;
    if (!album.itunesId && itunesAlbum.collectionId) albumUpdates.itunesId = String(itunesAlbum.collectionId);
    if (!album.deezerUrl && deezerSearch.albumLink) albumUpdates.deezerUrl = deezerSearch.albumLink;
    if (!album.deezerIdExt && deezerSearch.albumId) albumUpdates.deezerIdExt = String(deezerSearch.albumId);
    if (Object.keys(albumUpdates).length > 0) {
      await prisma.album.update({ where: { id: album.id }, data: albumUpdates }).catch(() => {});
      Object.assign(album, albumUpdates);
    }
    // Genius fallback for image
    if (!album.image) {
      const geniusAlbum = await searchGeniusAlbum(album.name, album.artist.name);
      if (geniusAlbum.image) {
        await prisma.album.update({ where: { id: album.id }, data: { image: geniusAlbum.image } }).catch(() => {});
        Object.assign(album, { image: geniusAlbum.image });
      }
    }
  }

  // --- 2b. Re-verify against Spotify and populate tracks ---
  let spotifyAlbum: Awaited<ReturnType<typeof getSpotifyAlbum>> = null;
  const needsSpotifyVerify = album.spotifyId && (
    album.tracks.length === 0 || !album.image || (album.totalTracks > 0 && album.tracks.length < album.totalTracks)
  );
  if (needsSpotifyVerify) {
    spotifyAlbum = await getSpotifyAlbum(album.spotifyId!);
    if (spotifyAlbum) {
      const verifyUpdates: Record<string, string | number> = {};
      if (spotifyAlbum.totalTracks > album.totalTracks) {
        verifyUpdates.totalTracks = spotifyAlbum.totalTracks;
      }
      if (spotifyAlbum.name && spotifyAlbum.name !== album.name) {
        verifyUpdates.name = spotifyAlbum.name;
      }
      if (!album.image && spotifyAlbum.image) {
        verifyUpdates.image = spotifyAlbum.image;
      }
      if (Object.keys(verifyUpdates).length > 0) {
        await prisma.album.update({ where: { id: album.id }, data: verifyUpdates }).catch(() => {});
        Object.assign(album, verifyUpdates);
      }
    }
  }

  // --- 3. Populate tracks: Spotify first, then iTunes, then Deezer ---
  // Clear wrong-artist tracks (from bad cross-platform matches)
  if (album.tracks.length > 0 && album.spotifyId) {
    const albumArtistLower = album.artist.name.toLowerCase().trim();
    const wrongTracks = album.tracks.filter((t) => {
      if (t.spotifyId) return false;
      const trackArtistLower = t.artist.name.toLowerCase().trim();
      return trackArtistLower !== albumArtistLower;
    });
    if (wrongTracks.length > 0 && wrongTracks.length >= album.tracks.length * 0.5) {
      const wrongIds = wrongTracks.map((t) => t.id);
      await prisma.trackArtist.deleteMany({ where: { trackId: { in: wrongIds } } }).catch(() => {});
      await prisma.track.deleteMany({ where: { id: { in: wrongIds } } }).catch(() => {});
      album = (await refetchAlbum(slug))!;
    }
  }

  const expectedTracks = album.totalTracks || 0;
  const needsTrackPopulation = album.tracks.length === 0
    || (expectedTracks > 0 && album.tracks.length < expectedTracks);

  if (needsTrackPopulation) {
    let populated = false;

    // Try Spotify (best source — we already have the full track list)
    if (spotifyAlbum && spotifyAlbum.tracks.length > 0) {
      for (const st of spotifyAlbum.tracks) {
        const primaryArtist = st.artists[0];
        const primaryArtistName = primaryArtist?.name ?? album.artist.name;
        const trackSlug = makeTrackSlug(st.name, primaryArtistName);

        let primaryArtistId = album.artist.id;
        if (primaryArtistName.toLowerCase() !== album.artist.name.toLowerCase()) {
          const artistSlug = makeArtistSlug(primaryArtistName);
          let artist = await prisma.artist.findUnique({ where: { slug: artistSlug } });
          if (!artist) {
            artist = await prisma.artist.create({
              data: {
                name: primaryArtistName, slug: artistSlug,
                spotifyId: primaryArtist?.id, spotifyUrl: primaryArtist?.url,
              },
            }).catch(() => null);
            if (!artist) artist = await prisma.artist.findUnique({ where: { slug: artistSlug } });
          }
          if (artist) primaryArtistId = artist.id;
        }

        let trackRecord = await prisma.track.findUnique({ where: { slug: trackSlug } });
        if (trackRecord) {
          if (!trackRecord.albumId || trackRecord.albumId !== album.id) {
            await prisma.track.update({ where: { id: trackRecord.id }, data: { albumId: album.id } }).catch(() => {});
          }
        } else {
          trackRecord = await prisma.track.create({
            data: {
              name: st.name,
              slug: trackSlug,
              artistId: primaryArtistId,
              albumId: album.id,
              image: album.image,
              durationMs: st.durationMs,
              spotifyId: st.id,
              spotifyUrl: st.url,
            },
          }).catch(() => null);
        }

        // Create TrackArtist entries for all artists on this track
        if (trackRecord && st.artists.length > 0) {
          await prisma.trackArtist.upsert({
            where: { trackId_artistId: { trackId: trackRecord.id, artistId: primaryArtistId } },
            update: {},
            create: { trackId: trackRecord.id, artistId: primaryArtistId, role: "primary" },
          }).catch(() => {});
          for (const spArtist of st.artists.slice(1)) {
            const featSlug = makeArtistSlug(spArtist.name);
            let featArtist = await prisma.artist.findUnique({ where: { slug: featSlug } });
            if (!featArtist) {
              featArtist = await prisma.artist.create({
                data: { name: spArtist.name, slug: featSlug, spotifyId: spArtist.id, spotifyUrl: spArtist.url },
              }).catch(() => null);
              if (!featArtist) featArtist = await prisma.artist.findUnique({ where: { slug: featSlug } });
            }
            if (featArtist) {
              await prisma.trackArtist.upsert({
                where: { trackId_artistId: { trackId: trackRecord.id, artistId: featArtist.id } },
                update: {},
                create: { trackId: trackRecord.id, artistId: featArtist.id, role: "featured" },
              }).catch(() => {});
            }
          }
        }
      }
      populated = true;
    }

    // iTunes fallback
    if (!populated) {
      let itunesCollectionId = album.itunesId ? parseInt(album.itunesId) : null;
      if (!itunesCollectionId) {
        const itunesAlbum = await searchItunesAlbum(album.name, album.artist.name);
        if (itunesAlbum.collectionId) {
          itunesCollectionId = itunesAlbum.collectionId;
          const updates: Record<string, string | number> = { itunesId: String(itunesAlbum.collectionId) };
          if (itunesAlbum.collectionViewUrl) updates.itunesUrl = itunesAlbum.collectionViewUrl;
          if (!album.image && itunesAlbum.artworkUrl) updates.image = itunesAlbum.artworkUrl;
          await prisma.album.update({ where: { id: album.id }, data: updates }).catch(() => {});
        }
      }
      if (itunesCollectionId) {
        const itunesAlbum = await getItunesAlbumTracks(itunesCollectionId);
        if (itunesAlbum.tracks.length > 0) {
          const albumUpdate: Record<string, string | number> = {};
          if (!album.image && itunesAlbum.albumArt) albumUpdate.image = itunesAlbum.albumArt;
          if (!album.releaseDate && itunesAlbum.releaseDate) albumUpdate.releaseDate = itunesAlbum.releaseDate;
          if (album.totalTracks === 0) albumUpdate.totalTracks = itunesAlbum.tracks.length;
          if (Object.keys(albumUpdate).length > 0) {
            await prisma.album.update({ where: { id: album.id }, data: albumUpdate }).catch(() => {});
          }

          for (const it of itunesAlbum.tracks) {
            const primaryArtistName = it.artistName || album.artist.name;
            const trackSlug = makeTrackSlug(it.name, primaryArtistName);

            let primaryArtistId = album.artist.id;
            if (primaryArtistName.toLowerCase() !== album.artist.name.toLowerCase()) {
              const artistSlug = makeArtistSlug(primaryArtistName);
              const artist = await prisma.artist.upsert({
                where: { slug: artistSlug },
                update: {},
                create: { name: primaryArtistName, slug: artistSlug },
              }).catch(() => null);
              if (artist) primaryArtistId = artist.id;
            }

            await prisma.track.upsert({
              where: { slug: trackSlug },
              update: { albumId: album.id },
              create: {
                name: it.name,
                slug: trackSlug,
                artistId: primaryArtistId,
                albumId: album.id,
                image: itunesAlbum.albumArt,
                durationMs: it.durationMs,
                previewUrl: it.previewUrl,
                itunesUrl: it.trackViewUrl,
              },
            }).catch(() => null);
          }
          populated = true;
        }
      }
    }

    // Deezer fallback
    if (!populated) {
      let deezerId = album.deezerIdExt ? parseInt(album.deezerIdExt) : null;
      if (!deezerId) {
        const search = await searchDeezer(album.name, album.artist.name);
        if (search.albumId) {
          deezerId = search.albumId;
          await prisma.album.update({
            where: { id: album.id },
            data: { deezerIdExt: String(search.albumId), deezerUrl: search.albumLink },
          }).catch(() => {});
        }
      }
      if (deezerId) {
        const deezerAlbum = await getDeezerAlbum(deezerId);
        if (deezerAlbum && deezerAlbum.tracks.length > 0) {
          const albumUpdate: Record<string, string | number> = {};
          if (!album.image && deezerAlbum.cover) albumUpdate.image = deezerAlbum.cover;
          if (!album.releaseDate && deezerAlbum.releaseDate) albumUpdate.releaseDate = deezerAlbum.releaseDate;
          if (album.totalTracks === 0) albumUpdate.totalTracks = deezerAlbum.nbTracks;
          if (Object.keys(albumUpdate).length > 0) {
            await prisma.album.update({ where: { id: album.id }, data: albumUpdate }).catch(() => {});
          }

          for (const dt of deezerAlbum.tracks) {
            const primaryArtist = dt.artists[0];
            const primaryArtistName = primaryArtist?.name ?? album.artist.name;
            const trackSlug = makeTrackSlug(dt.title, primaryArtistName);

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

            await prisma.track.upsert({
              where: { slug: trackSlug },
              update: { albumId: album.id },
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
          }
          populated = true;
        }
      }
    }

    if (populated) {
      album = await refetchAlbum(slug);
      if (!album) return NextResponse.json({ error: "Album not found" }, { status: 404 });
    }
  }

  // --- 4. Singles fallback ---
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
      album = await refetchAlbum(slug);
      if (!album) return NextResponse.json({ error: "Album not found" }, { status: 404 });
    }
  }

  // --- 5. Backfill trackArtists from Deezer ---
  const needsArtistBackfill = album.tracks.length > 0 && album.tracks.some((t) => t.trackArtists.length === 0);
  if (needsArtistBackfill) {
    let backfilled = false;

    let deezerId = album.deezerIdExt ? parseInt(album.deezerIdExt) : null;
    if (!deezerId) {
      const search = await searchDeezer(album.name, album.artist.name);
      if (search.albumId) deezerId = search.albumId;
    }
    if (deezerId) {
      const deezerAlbum = await getDeezerAlbum(deezerId);
      if (deezerAlbum) {
        backfilled = await backfillTrackArtistsFromSource(
          album.id, album.tracks, deezerAlbum.tracks.map((dt) => ({
            name: dt.title,
            externalId: String(dt.id),
            externalIdField: "deezerIdExt" as const,
            artists: dt.artists.map((a, i) => ({
              name: a.name, role: i === 0 ? "primary" : "featured",
              deezerIdExt: String(a.id),
            })),
          }))
        );
      }
    }

    if (backfilled) {
      album = await refetchAlbum(slug);
      if (!album) return NextResponse.json({ error: "Album not found" }, { status: 404 });
    }
  }

  // --- 6. Parse "feat./with" from track names ---
  const stillNeedsArtists = album.tracks.filter((t) => !t.trackArtists.some((ta) => ta.role === "featured"));
  if (stillNeedsArtists.length > 0) {
    const featPattern = /(?:[\(\[]\s*)?(?:feat\.?|ft\.?|featuring|with)\s+(.+?)(?:[\)\]]|$)/i;
    let didBackfill = false;
    for (const t of stillNeedsArtists) {
      const match = t.name.match(featPattern);
      if (!match) continue;
      const featNames = match[1].split(/\s*[,&]\s*/);
      const albumArtistRecord = await prisma.artist.findUnique({ where: { slug: album.artist.slug } });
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
      album = await refetchAlbum(slug);
      if (!album) return NextResponse.json({ error: "Album not found" }, { status: 404 });
    }
  }

  // --- 7. Genius fallback for featured artists ---
  const onlyPrimary = album.tracks.filter((t) => t.trackArtists.length <= 1);
  if (onlyPrimary.length > 0 && album.tracks.length > 0) {
    const geniusAlbum = await searchGeniusAlbum(album.name, album.artist.name);
    if (geniusAlbum.id) {
      const geniusTracks = await getGeniusAlbumTracks(geniusAlbum.id);
      if (geniusTracks && geniusTracks.tracks.length > 0) {
        let didBackfill = false;
        const featPattern = /\s+feat\.\s+(.+)$/i;
        for (const gt of geniusTracks.tracks) {
          const match = gt.artistNames.match(featPattern);
          if (!match) continue;
          const baseName = gt.title.replace(/\s*[\(\[].*?[\)\]]\s*/g, "").trim();
          const dbTrack = onlyPrimary.find(
            (t) => t.name.toLowerCase() === gt.title.toLowerCase() || t.name.toLowerCase() === baseName.toLowerCase()
          );
          if (!dbTrack) continue;
          const featNames = match[1].split(/\s*[,&]\s*/);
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
                where: { trackId_artistId: { trackId: dbTrack.id, artistId: featArtist.id } },
                update: {},
                create: { trackId: dbTrack.id, artistId: featArtist.id, role: "featured" },
              }).catch(() => {});
              didBackfill = true;
            }
          }
        }
        if (didBackfill) {
          album = await refetchAlbum(slug);
          if (!album) return NextResponse.json({ error: "Album not found" }, { status: 404 });
        }
      }
    }
  }

  // --- 8. Backfill album image from track ---
  if (!album.image) {
    const trackImage = album.tracks.find((t) => t.image)?.image ?? null;
    if (trackImage) {
      await prisma.album.update({ where: { id: album.id }, data: { image: trackImage } }).catch(() => {});
      (album as typeof album & { image: string }).image = trackImage;
    }
  }

  return NextResponse.json({ album });
}

async function resolveAlbumFromSlug(slug: string) {
  const words = slug.split("-");

  // Try splitting the slug into artist prefix + album suffix by matching existing artists
  for (let i = 1; i < words.length; i++) {
    const candidateArtistSlug = words.slice(0, i).join("-");
    const candidateAlbumName = words.slice(i).join(" ");
    const existingArtist = await prisma.artist.findUnique({ where: { slug: candidateArtistSlug } });
    if (existingArtist) {
      const sp = await searchSpotifyAlbum(candidateAlbumName, existingArtist.name);
      if (sp.id) {
        const spotifyAlbum = await getSpotifyAlbum(sp.id);
        const realAlbumName = spotifyAlbum?.name ?? candidateAlbumName;
        await prisma.album.upsert({
          where: { slug },
          update: {
            spotifyId: sp.id, spotifyUrl: sp.url,
            ...(sp.image ? { image: sp.image } : {}),
            name: realAlbumName,
            totalTracks: spotifyAlbum?.totalTracks ?? sp.totalTracks ?? 0,
          },
          create: {
            name: realAlbumName, slug, artistId: existingArtist.id,
            image: sp.image, releaseDate: sp.releaseDate,
            totalTracks: spotifyAlbum?.totalTracks ?? sp.totalTracks ?? 0,
            albumType: sp.albumType ?? undefined,
            spotifyId: sp.id, spotifyUrl: sp.url,
          },
        });
        return refetchAlbum(slug);
      }
      // Even without Spotify match, create the album under the known artist
      await prisma.album.create({
        data: { name: candidateAlbumName, slug, artistId: existingArtist.id },
      }).catch(() => {});
      return refetchAlbum(slug);
    }
  }

  // No known artist prefix found — try structured Spotify search with the full slug as freetext
  const query = words.join(" ");
  const sp = await searchSpotifyAlbum(query, "");
  if (!sp.id || !sp.artists.length) return null;

  const spotifyAlbum = await getSpotifyAlbum(sp.id);
  const realAlbumName = spotifyAlbum?.name ?? query;
  const primaryArtist = sp.artists[0];
  const artistSlug = makeArtistSlug(primaryArtist.name);

  // Validate: the resulting slug must match what was requested
  const expectedSlug = makeAlbumSlug(realAlbumName, primaryArtist.name);
  if (expectedSlug !== slug) return null;

  const artist = await prisma.artist.upsert({
    where: { slug: artistSlug },
    update: { ...(primaryArtist.id ? { spotifyId: primaryArtist.id, spotifyUrl: primaryArtist.url } : {}) },
    create: { name: primaryArtist.name, slug: artistSlug, spotifyId: primaryArtist.id, spotifyUrl: primaryArtist.url },
  });

  await prisma.album.upsert({
    where: { slug },
    update: {
      spotifyId: sp.id, spotifyUrl: sp.url,
      ...(sp.image ? { image: sp.image } : {}),
      name: realAlbumName,
      totalTracks: spotifyAlbum?.totalTracks ?? sp.totalTracks ?? 0,
    },
    create: {
      name: realAlbumName, slug, artistId: artist.id,
      image: sp.image, releaseDate: sp.releaseDate,
      totalTracks: spotifyAlbum?.totalTracks ?? sp.totalTracks ?? 0,
      albumType: sp.albumType ?? undefined,
      spotifyId: sp.id, spotifyUrl: sp.url,
    },
  });

  return refetchAlbum(slug);
}

// --- Helper: backfill trackArtists from Deezer ---
async function backfillTrackArtistsFromSource(
  albumId: string,
  dbTracks: { id: string; name: string; trackArtists: { role: string }[] }[],
  sourceTracks: {
    name: string;
    externalId: string;
    externalIdField: "deezerIdExt";
    artists: { name: string; role: string; deezerIdExt?: string }[];
  }[]
): Promise<boolean> {
  let didBackfill = false;
  for (const st of sourceTracks) {
    const baseName = st.name.replace(/\s*[\(\[].*?[\)\]]\s*/g, "").trim();
    const dbTrack = dbTracks.find((t) => {
      if (t.trackArtists.length > 0) return false;
      const tLower = t.name.toLowerCase();
      return tLower === st.name.toLowerCase() || tLower === baseName.toLowerCase() || tLower.startsWith(baseName.toLowerCase());
    });
    if (!dbTrack) continue;

    for (let i = 0; i < st.artists.length; i++) {
      const a = st.artists[i];
      const artistSlug = makeArtistSlug(a.name);
      const artistRecord = await prisma.artist.upsert({
        where: { slug: artistSlug },
        update: {},
        create: {
          name: a.name,
          slug: artistSlug,
          ...(a.deezerIdExt ? { deezerIdExt: a.deezerIdExt } : {}),
        },
      }).catch(() => null);
      if (artistRecord) {
        await prisma.trackArtist.upsert({
          where: { trackId_artistId: { trackId: dbTrack.id, artistId: artistRecord.id } },
          update: {},
          create: { trackId: dbTrack.id, artistId: artistRecord.id, role: i === 0 ? "primary" : "featured" },
        }).catch(() => {});
        didBackfill = true;
      }
    }
  }
  return didBackfill;
}
