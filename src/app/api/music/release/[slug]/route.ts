import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  searchSpotifyRelease,
  getSpotifyRelease,
  getDeezerRelease,
  searchItunesRelease,
  getItunesReleaseTracks,
  searchGeniusRelease,
  getGeniusReleaseTracks,
  makeArtistSlug,
  makeReleaseSlug,
  makeTrackSlug,
  searchDeezer,
  searchItunes,
} from "@/lib/music-services";

const trackSelect = {
  id: true, name: true, slug: true, image: true, durationMs: true, previewUrl: true, spotifyId: true,
  artist: { select: { name: true, slug: true } },
  trackArtists: { select: { role: true, artist: { select: { name: true, slug: true } } }, orderBy: { id: "asc" as const } },
};

const releaseInclude = {
  artist: { select: { id: true, name: true, slug: true, image: true } },
  tracks: { select: trackSelect, orderBy: { id: "asc" as const } },
} as const;

function refetchRelease(slug: string) {
  return prisma.release.findUnique({ where: { slug }, include: releaseInclude });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  let release = await refetchRelease(slug);

  if (!release) {
    release = await resolveReleaseFromSlug(slug);
  }

  if (!release) {
    return NextResponse.json({ error: "Release not found" }, { status: 404 });
  }

  // --- 1. Spotify lookup (primary source) ---
  if (!release.spotifyId) {
    const spotify = await searchSpotifyRelease(release.name, release.artist.name);
    if (spotify.id) {
      const updates: Record<string, string | number> = {
        spotifyId: spotify.id,
        spotifyUrl: spotify.url!,
      };
      if (spotify.image && !release.image) updates.image = spotify.image;
      if (spotify.releaseDate && !release.releaseDate) updates.releaseDate = spotify.releaseDate;
      if (spotify.totalTracks && release.totalTracks === 0) updates.totalTracks = spotify.totalTracks;
      if (spotify.releaseType) updates.releaseType = spotify.releaseType;
      await prisma.release.update({ where: { id: release.id }, data: updates }).catch(() => {});
      Object.assign(release, updates);
    }
  }

  // --- 2. Backfill missing sources and images (iTunes > Genius for images) ---
  if (!release.itunesUrl || !release.deezerUrl || !release.image) {
    const [itunesRelease, deezerSearch] = await Promise.all([
      (!release.itunesUrl || !release.itunesId || !release.image) ? searchItunesRelease(release.name, release.artist.name) : Promise.resolve({ artworkUrl: null, collectionViewUrl: null, collectionId: null, artistId: null, artistViewUrl: null, releaseDate: null, trackCount: null, collectionType: null }),
      !release.deezerUrl ? searchDeezer(release.name, release.artist.name) : Promise.resolve({ id: null, previewUrl: null, artistId: null, releaseId: null, releaseCover: null, link: null, artistLink: null, releaseLink: null }),
    ]);
    const releaseUpdates: Record<string, string | number> = {};
    if (!release.image && itunesRelease.artworkUrl) releaseUpdates.image = itunesRelease.artworkUrl;
    if (!release.itunesUrl && itunesRelease.collectionViewUrl) releaseUpdates.itunesUrl = itunesRelease.collectionViewUrl;
    if (!release.itunesId && itunesRelease.collectionId) releaseUpdates.itunesId = String(itunesRelease.collectionId);
    if (!release.deezerUrl && deezerSearch.releaseLink) releaseUpdates.deezerUrl = deezerSearch.releaseLink;
    if (!release.deezerIdExt && deezerSearch.releaseId) releaseUpdates.deezerIdExt = String(deezerSearch.releaseId);
    if (Object.keys(releaseUpdates).length > 0) {
      await prisma.release.update({ where: { id: release.id }, data: releaseUpdates }).catch(() => {});
      Object.assign(release, releaseUpdates);
    }
    // Genius fallback for image
    if (!release.image) {
      const geniusRelease = await searchGeniusRelease(release.name, release.artist.name);
      if (geniusRelease.image) {
        await prisma.release.update({ where: { id: release.id }, data: { image: geniusRelease.image } }).catch(() => {});
        Object.assign(release, { image: geniusRelease.image });
      }
    }
  }

  // --- 2b. Re-verify against Spotify and populate tracks ---
  let spotifyRelease: Awaited<ReturnType<typeof getSpotifyRelease>> = null;
  const needsSpotifyVerify = release.spotifyId && (
    release.tracks.length === 0 || !release.image || (release.totalTracks > 0 && release.tracks.length < release.totalTracks)
  );
  if (needsSpotifyVerify) {
    spotifyRelease = await getSpotifyRelease(release.spotifyId!);
    if (spotifyRelease) {
      const verifyUpdates: Record<string, string | number> = {};
      if (spotifyRelease.totalTracks > release.totalTracks) {
        verifyUpdates.totalTracks = spotifyRelease.totalTracks;
      }
      if (spotifyRelease.name && spotifyRelease.name !== release.name) {
        verifyUpdates.name = spotifyRelease.name;
      }
      if (!release.image && spotifyRelease.image) {
        verifyUpdates.image = spotifyRelease.image;
      }
      if (Object.keys(verifyUpdates).length > 0) {
        await prisma.release.update({ where: { id: release.id }, data: verifyUpdates }).catch(() => {});
        Object.assign(release, verifyUpdates);
      }
    }
  }

  // --- 3. Populate tracks: Spotify first, then iTunes, then Deezer ---
  // Clear wrong-artist tracks (from bad cross-platform matches)
  if (release.tracks.length > 0 && release.spotifyId) {
    const releaseArtistLower = release.artist.name.toLowerCase().trim();
    const wrongTracks = release.tracks.filter((t) => {
      if (t.spotifyId) return false;
      const trackArtistLower = t.artist.name.toLowerCase().trim();
      return trackArtistLower !== releaseArtistLower;
    });
    if (wrongTracks.length > 0 && wrongTracks.length >= release.tracks.length * 0.5) {
      const wrongIds = wrongTracks.map((t) => t.id);
      await prisma.trackArtist.deleteMany({ where: { trackId: { in: wrongIds } } }).catch(() => {});
      await prisma.track.deleteMany({ where: { id: { in: wrongIds } } }).catch(() => {});
      release = (await refetchRelease(slug))!;
    }
  }

  const expectedTracks = release.totalTracks || 0;
  const needsTrackPopulation = release.tracks.length === 0
    || (expectedTracks > 0 && release.tracks.length < expectedTracks);

  if (needsTrackPopulation) {
    let populated = false;

    // Try Spotify (best source — we already have the full track list)
    if (spotifyRelease && spotifyRelease.tracks.length > 0) {
      for (const st of spotifyRelease.tracks) {
        const primaryArtist = st.artists[0];
        const primaryArtistName = primaryArtist?.name ?? release.artist.name;
        const trackSlug = makeTrackSlug(st.name, primaryArtistName);

        let primaryArtistId = release.artist.id;
        if (primaryArtistName.toLowerCase() !== release.artist.name.toLowerCase()) {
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
          if (!trackRecord.releaseId || trackRecord.releaseId !== release.id) {
            await prisma.track.update({ where: { id: trackRecord.id }, data: { releaseId: release.id } }).catch(() => {});
          }
        } else {
          trackRecord = await prisma.track.create({
            data: {
              name: st.name,
              slug: trackSlug,
              artistId: primaryArtistId,
              releaseId: release.id,
              image: release.image,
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
      let itunesCollectionId = release.itunesId ? parseInt(release.itunesId) : null;
      if (!itunesCollectionId) {
        const itunesRelease = await searchItunesRelease(release.name, release.artist.name);
        if (itunesRelease.collectionId) {
          itunesCollectionId = itunesRelease.collectionId;
          const updates: Record<string, string | number> = { itunesId: String(itunesRelease.collectionId) };
          if (itunesRelease.collectionViewUrl) updates.itunesUrl = itunesRelease.collectionViewUrl;
          if (!release.image && itunesRelease.artworkUrl) updates.image = itunesRelease.artworkUrl;
          await prisma.release.update({ where: { id: release.id }, data: updates }).catch(() => {});
        }
      }
      if (itunesCollectionId) {
        const itunesRelease = await getItunesReleaseTracks(itunesCollectionId);
        if (itunesRelease.tracks.length > 0) {
          const releaseUpdate: Record<string, string | number> = {};
          if (!release.image && itunesRelease.releaseArt) releaseUpdate.image = itunesRelease.releaseArt;
          if (!release.releaseDate && itunesRelease.releaseDate) releaseUpdate.releaseDate = itunesRelease.releaseDate;
          if (release.totalTracks === 0) releaseUpdate.totalTracks = itunesRelease.tracks.length;
          if (Object.keys(releaseUpdate).length > 0) {
            await prisma.release.update({ where: { id: release.id }, data: releaseUpdate }).catch(() => {});
          }

          for (const it of itunesRelease.tracks) {
            const primaryArtistName = it.artistName || release.artist.name;
            const trackSlug = makeTrackSlug(it.name, primaryArtistName);

            let primaryArtistId = release.artist.id;
            if (primaryArtistName.toLowerCase() !== release.artist.name.toLowerCase()) {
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
              update: { releaseId: release.id },
              create: {
                name: it.name,
                slug: trackSlug,
                artistId: primaryArtistId,
                releaseId: release.id,
                image: itunesRelease.releaseArt,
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
      let deezerId = release.deezerIdExt ? parseInt(release.deezerIdExt) : null;
      if (!deezerId) {
        const search = await searchDeezer(release.name, release.artist.name);
        if (search.releaseId) {
          deezerId = search.releaseId;
          await prisma.release.update({
            where: { id: release.id },
            data: { deezerIdExt: String(search.releaseId), deezerUrl: search.releaseLink },
          }).catch(() => {});
        }
      }
      if (deezerId) {
        const deezerRelease = await getDeezerRelease(deezerId);
        if (deezerRelease && deezerRelease.tracks.length > 0) {
          const releaseUpdate: Record<string, string | number> = {};
          if (!release.image && deezerRelease.cover) releaseUpdate.image = deezerRelease.cover;
          if (!release.releaseDate && deezerRelease.releaseDate) releaseUpdate.releaseDate = deezerRelease.releaseDate;
          if (release.totalTracks === 0) releaseUpdate.totalTracks = deezerRelease.nbTracks;
          if (Object.keys(releaseUpdate).length > 0) {
            await prisma.release.update({ where: { id: release.id }, data: releaseUpdate }).catch(() => {});
          }

          for (const dt of deezerRelease.tracks) {
            const primaryArtist = dt.artists[0];
            const primaryArtistName = primaryArtist?.name ?? release.artist.name;
            const trackSlug = makeTrackSlug(dt.title, primaryArtistName);

            let primaryArtistId = release.artist.id;
            if (primaryArtist && primaryArtist.name.toLowerCase() !== release.artist.name.toLowerCase()) {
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
              update: { releaseId: release.id },
              create: {
                name: dt.title,
                slug: trackSlug,
                artistId: primaryArtistId,
                releaseId: release.id,
                image: deezerRelease.cover,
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
      release = await refetchRelease(slug);
      if (!release) return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }
  }

  // --- 4. Singles fallback ---
  if (release.tracks.length === 0 && release.totalTracks <= 2) {
    const trackSlug = makeTrackSlug(release.name, release.artist.name);
    let track = await prisma.track.findUnique({ where: { slug: trackSlug } });
    if (track) {
      if (!track.releaseId) {
        await prisma.track.update({ where: { id: track.id }, data: { releaseId: release.id } }).catch(() => {});
      }
    } else {
      track = await prisma.track.create({
        data: {
          name: release.name,
          slug: trackSlug,
          artistId: release.artist.id,
          releaseId: release.id,
          image: release.image,
          durationMs: 0,
        },
      }).catch(() => null);
    }
    if (track) {
      release = await refetchRelease(slug);
      if (!release) return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }
  }

  // --- 5. Backfill trackArtists from Deezer ---
  const needsArtistBackfill = release.tracks.length > 0 && release.tracks.some((t) => t.trackArtists.length === 0);
  if (needsArtistBackfill) {
    let backfilled = false;

    let deezerId = release.deezerIdExt ? parseInt(release.deezerIdExt) : null;
    if (!deezerId) {
      const search = await searchDeezer(release.name, release.artist.name);
      if (search.releaseId) deezerId = search.releaseId;
    }
    if (deezerId) {
      const deezerRelease = await getDeezerRelease(deezerId);
      if (deezerRelease) {
        backfilled = await backfillTrackArtistsFromSource(
          release.id, release.tracks, deezerRelease.tracks.map((dt) => ({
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
      release = await refetchRelease(slug);
      if (!release) return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }
  }

  // --- 6. Parse "feat./with" from track names ---
  const stillNeedsArtists = release.tracks.filter((t) => !t.trackArtists.some((ta) => ta.role === "featured"));
  if (stillNeedsArtists.length > 0) {
    const featPattern = /(?:[\(\[]\s*)?(?:feat\.?|ft\.?|featuring|with)\s+(.+?)(?:[\)\]]|$)/i;
    let didBackfill = false;
    for (const t of stillNeedsArtists) {
      const match = t.name.match(featPattern);
      if (!match) continue;
      const featNames = match[1].split(/\s*[,&]\s*/);
      const releaseArtistRecord = await prisma.artist.findUnique({ where: { slug: release.artist.slug } });
      if (releaseArtistRecord) {
        await prisma.trackArtist.upsert({
          where: { trackId_artistId: { trackId: t.id, artistId: releaseArtistRecord.id } },
          update: {},
          create: { trackId: t.id, artistId: releaseArtistRecord.id, role: "primary" },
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
      release = await refetchRelease(slug);
      if (!release) return NextResponse.json({ error: "Release not found" }, { status: 404 });
    }
  }

  // --- 7. Genius fallback for featured artists ---
  const onlyPrimary = release.tracks.filter((t) => t.trackArtists.length <= 1);
  if (onlyPrimary.length > 0 && release.tracks.length > 0) {
    const geniusRelease = await searchGeniusRelease(release.name, release.artist.name);
    if (geniusRelease.id) {
      const geniusTracks = await getGeniusReleaseTracks(geniusRelease.id);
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
          release = await refetchRelease(slug);
          if (!release) return NextResponse.json({ error: "Release not found" }, { status: 404 });
        }
      }
    }
  }

  // --- 8. Backfill release image from track ---
  if (!release.image) {
    const trackImage = release.tracks.find((t) => t.image)?.image ?? null;
    if (trackImage) {
      await prisma.release.update({ where: { id: release.id }, data: { image: trackImage } }).catch(() => {});
      (release as typeof release & { image: string }).image = trackImage;
    }
  }

  return NextResponse.json({ release });
}

async function resolveReleaseFromSlug(slug: string) {
  const words = slug.split("-");

  // Try splitting the slug into artist prefix + release suffix by matching existing artists
  for (let i = 1; i < words.length; i++) {
    const candidateArtistSlug = words.slice(0, i).join("-");
    const candidateAlbumName = words.slice(i).join(" ");
    const existingArtist = await prisma.artist.findUnique({ where: { slug: candidateArtistSlug } });
    if (existingArtist) {
      const sp = await searchSpotifyRelease(candidateAlbumName, existingArtist.name);
      if (sp.id) {
        const spotifyRelease = await getSpotifyRelease(sp.id);
        const realAlbumName = spotifyRelease?.name ?? candidateAlbumName;
        await prisma.release.upsert({
          where: { slug },
          update: {
            spotifyId: sp.id, spotifyUrl: sp.url,
            ...(sp.image ? { image: sp.image } : {}),
            name: realAlbumName,
            totalTracks: spotifyRelease?.totalTracks ?? sp.totalTracks ?? 0,
          },
          create: {
            name: realAlbumName, slug, artistId: existingArtist.id,
            image: sp.image, releaseDate: sp.releaseDate,
            totalTracks: spotifyRelease?.totalTracks ?? sp.totalTracks ?? 0,
            releaseType: sp.releaseType ?? undefined,
            spotifyId: sp.id, spotifyUrl: sp.url,
          },
        });
        return refetchRelease(slug);
      }
      // Even without Spotify match, create the release under the known artist
      await prisma.release.create({
        data: { name: candidateAlbumName, slug, artistId: existingArtist.id },
      }).catch(() => {});
      return refetchRelease(slug);
    }
  }

  // No known artist prefix found — try structured Spotify search with the full slug as freetext
  const query = words.join(" ");
  const sp = await searchSpotifyRelease(query, "");
  if (!sp.id || !sp.artists.length) return null;

  const spotifyRelease = await getSpotifyRelease(sp.id);
  const realAlbumName = spotifyRelease?.name ?? query;
  const primaryArtist = sp.artists[0];
  const artistSlug = makeArtistSlug(primaryArtist.name);

  // Validate: the resulting slug must match what was requested
  const expectedSlug = makeReleaseSlug(realAlbumName, primaryArtist.name);
  if (expectedSlug !== slug) return null;

  const artist = await prisma.artist.upsert({
    where: { slug: artistSlug },
    update: { ...(primaryArtist.id ? { spotifyId: primaryArtist.id, spotifyUrl: primaryArtist.url } : {}) },
    create: { name: primaryArtist.name, slug: artistSlug, spotifyId: primaryArtist.id, spotifyUrl: primaryArtist.url },
  });

  await prisma.release.upsert({
    where: { slug },
    update: {
      spotifyId: sp.id, spotifyUrl: sp.url,
      ...(sp.image ? { image: sp.image } : {}),
      name: realAlbumName,
      totalTracks: spotifyRelease?.totalTracks ?? sp.totalTracks ?? 0,
    },
    create: {
      name: realAlbumName, slug, artistId: artist.id,
      image: sp.image, releaseDate: sp.releaseDate,
      totalTracks: spotifyRelease?.totalTracks ?? sp.totalTracks ?? 0,
      releaseType: sp.releaseType ?? undefined,
      spotifyId: sp.id, spotifyUrl: sp.url,
    },
  });

  return refetchRelease(slug);
}

// --- Helper: backfill trackArtists from Deezer ---
async function backfillTrackArtistsFromSource(
  releaseId: string,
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
