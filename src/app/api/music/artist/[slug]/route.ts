import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  searchSpotifyArtist,
  getSpotifyArtist,
  getSpotifyArtistReleases,
  getItunesArtistReleases,
  searchItunesRelease,
  getDeezerArtist,
  getDeezerArtistTopTracks,
  getDeezerArtistReleases,
  getDeezerRelease,
  searchDeezer,
  searchItunes,
  searchGenius,
  searchGeniusArtist,
  getGeniusArtistReleases,
  getGeniusArtistSongs,
  searchItunesArtist,
  makeTrackSlug,
  makeReleaseSlug,
} from "@/lib/music-services";

export const maxDuration = 60;

const releaseSelect = {
  id: true, name: true, slug: true, image: true, releaseDate: true,
  releaseType: true, totalTracks: true, deezerIdExt: true, spotifyId: true, spotifyUrl: true,
};
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  let artist = await prisma.artist.findUnique({
    where: { slug },
    include: {
      releases: { select: releaseSelect, orderBy: { releaseDate: "desc" } },
      _count: { select: { tracks: true } },
    },
  });

  const { searchParams } = new URL(_request.url);
  const hintSpotifyId = searchParams.get("spotifyId");

  if (!artist) {
    const name = slug.replace(/-/g, " ");

    let sp;
    if (hintSpotifyId) {
      const full = await getSpotifyArtist(hintSpotifyId);
      sp = full ? { id: hintSpotifyId, url: full.url, image: full.image, imageLarge: full.imageLarge, genres: full.genres } : await searchSpotifyArtist(name);
    } else {
      sp = await searchSpotifyArtist(name);
    }
    if (sp.id) {
      await prisma.artist.upsert({
        where: { slug },
        update: { spotifyId: sp.id, spotifyUrl: sp.url, ...(sp.image ? { image: sp.image } : {}), ...(sp.imageLarge ? { imageLarge: sp.imageLarge } : {}), ...(sp.genres && sp.genres.length > 0 ? { genres: sp.genres } : {}) },
        create: { name, slug, spotifyId: sp.id, spotifyUrl: sp.url, image: sp.image, imageLarge: sp.imageLarge, genres: sp.genres ?? [] },
      });
      artist = await prisma.artist.findUnique({
        where: { slug },
        include: {
          releases: { select: releaseSelect, orderBy: { releaseDate: "desc" } },
          _count: { select: { tracks: true } },
        },
      });
    }
  }

  if (artist && hintSpotifyId && artist.spotifyId !== hintSpotifyId) {
    const full = await getSpotifyArtist(hintSpotifyId);
    if (full) {
      await prisma.release.deleteMany({ where: { artistId: artist.id } }).catch(() => {});
      await prisma.track.deleteMany({ where: { artistId: artist.id } }).catch(() => {});
      await prisma.artist.update({
        where: { id: artist.id },
        data: {
          spotifyId: hintSpotifyId,
          spotifyUrl: full.url,
          image: full.image,
          imageLarge: full.imageLarge,
          genres: full.genres ?? [],
          deezerIdExt: null,
          deezerUrl: null,
          itunesId: null,
          itunesUrl: null,
          geniusId: null,
          geniusUrl: null,
        },
      });
      artist = await prisma.artist.findUnique({
        where: { slug },
        include: {
          releases: { select: releaseSelect, orderBy: { releaseDate: "desc" } },
          _count: { select: { tracks: true } },
        },
      });
    }
  }

  if (!artist) {
    return NextResponse.json({ error: "Artist not found" }, { status: 404 });
  }

  try {
  // --- 1. Spotify: primary source for artist info ---
  if (!artist.spotifyId) {
    const sp = await searchSpotifyArtist(artist.name);
    if (sp.id) {
      const updates: Record<string, unknown> = {
        spotifyId: sp.id,
        spotifyUrl: sp.url,
      };
      if (!artist.image && sp.image) updates.image = sp.image;
      if (!artist.imageLarge && sp.imageLarge) updates.imageLarge = sp.imageLarge;
      if (artist.genres.length === 0 && sp.genres.length > 0) updates.genres = sp.genres;
      await prisma.artist.update({ where: { id: artist.id }, data: updates }).catch(() => {});
      Object.assign(artist, updates);
    }
  }

  // Fetch artist images from Spotify if still missing
  if (artist.spotifyId && (!artist.image || !artist.imageLarge)) {
    const sp = await getSpotifyArtist(artist.spotifyId);
    if (sp) {
      const updates: Record<string, string> = {};
      if (!artist.image && sp.image) updates.image = sp.image;
      if (!artist.imageLarge && sp.imageLarge) updates.imageLarge = sp.imageLarge;
      if (Object.keys(updates).length > 0) {
        await prisma.artist.update({ where: { id: artist.id }, data: updates }).catch(() => {});
        Object.assign(artist, updates);
      }
    }
  }

  // --- 2. Deezer fallback for artist images (only if already linked, never search by name) ---
  if ((!artist.image || !artist.imageLarge) && artist.deezerIdExt) {
    const deezerArtist = await getDeezerArtist(parseInt(artist.deezerIdExt));
    if (deezerArtist) {
      const updates: Record<string, string> = {};
      if (!artist.image && deezerArtist.image) updates.image = deezerArtist.image;
      if (!artist.imageLarge && deezerArtist.imageXl) updates.imageLarge = deezerArtist.imageXl;
      if (Object.keys(updates).length > 0) {
        await prisma.artist.update({ where: { id: artist.id }, data: updates }).catch(() => {});
        Object.assign(artist, updates);
      }
    }
  }

  // --- 2b. Backfill Genius artist link ---
  if (!artist.geniusId) {
    const ga = await searchGeniusArtist(artist.name);
    if (ga.id) {
      await prisma.artist.update({ where: { id: artist.id }, data: { geniusId: String(ga.id), geniusUrl: ga.url } }).catch(() => {});
      Object.assign(artist, { geniusId: String(ga.id), geniusUrl: ga.url });
    }
  }

  // --- 2c. Backfill iTunes artist link ---
  if (!artist.itunesId) {
    const ia = await searchItunesArtist(artist.name);
    if (ia.id) {
      await prisma.artist.update({ where: { id: artist.id }, data: { itunesId: String(ia.id), itunesUrl: ia.url } }).catch(() => {});
      Object.assign(artist, { itunesId: String(ia.id), itunesUrl: ia.url });
    }
  }

  // --- 3. Release enrichment: Genius primary, Spotify backup, then iTunes/Deezer ---
  const BATCH = 10;
  let releasesPopulated = artist.releases.length > 0;

  // Step 0: Genius albums (primary — no rate limiting issues)
  if (!releasesPopulated && artist.geniusId) {
    const geniusReleases = await getGeniusArtistReleases(parseInt(artist.geniusId));
    if (geniusReleases.length > 0) {
      releasesPopulated = true;
      for (let i = 0; i < geniusReleases.length; i += BATCH) {
        await Promise.all(geniusReleases.slice(i, i + BATCH).map((ga) => {
          const releaseSlug = makeReleaseSlug(ga.name, artist!.name);
          return prisma.release.upsert({
            where: { slug: releaseSlug },
            update: {
              ...(ga.image ? { image: ga.image } : {}),
              ...(ga.releaseDate ? { releaseDate: ga.releaseDate } : {}),
            },
            create: {
              name: ga.name,
              slug: releaseSlug,
              artistId: artist!.id,
              image: ga.image,
              releaseDate: ga.releaseDate,
            },
          }).catch(() => {});
        }));
      }
    }
  }

  // Step 1: Spotify albums (backup — enrich with spotifyId, images, track counts)
  if (artist.spotifyId) {
    const spotifyReleases = await getSpotifyArtistReleases(artist.spotifyId);
    if (spotifyReleases.length > 0) {
      releasesPopulated = true;
      for (let i = 0; i < spotifyReleases.length; i += BATCH) {
        await Promise.all(spotifyReleases.slice(i, i + BATCH).map((sa) => {
          const releaseSlug = makeReleaseSlug(sa.name, artist!.name);
          return prisma.release.upsert({
            where: { slug: releaseSlug },
            update: {
              ...(sa.image ? { image: sa.image } : {}),
              ...(sa.releaseDate ? { releaseDate: sa.releaseDate } : {}),
              ...(sa.totalTracks ? { totalTracks: sa.totalTracks } : {}),
              ...(sa.releaseType ? { releaseType: sa.releaseType } : {}),
              spotifyId: sa.id,
              spotifyUrl: sa.url,
            },
            create: {
              name: sa.name,
              slug: releaseSlug,
              artistId: artist!.id,
              image: sa.image,
              releaseDate: sa.releaseDate,
              totalTracks: sa.totalTracks,
              releaseType: sa.releaseType,
              spotifyId: sa.id,
              spotifyUrl: sa.url,
            },
          }).catch(() => {});
        }));
      }
    }
  }

  // Step 2: iTunes fallback (only use existing itunesId)
  if (!releasesPopulated && artist.itunesId) {
    const itunesReleases = await getItunesArtistReleases(parseInt(artist.itunesId));
    if (itunesReleases.length > 0) {
      releasesPopulated = true;
      for (let i = 0; i < itunesReleases.length; i += BATCH) {
        await Promise.all(itunesReleases.slice(i, i + BATCH).map((ia) => {
          const releaseSlug = makeReleaseSlug(ia.name, artist!.name);
          return prisma.release.upsert({
            where: { slug: releaseSlug },
            update: {
              ...(ia.artworkUrl ? { image: ia.artworkUrl } : {}),
              ...(ia.releaseDate ? { releaseDate: ia.releaseDate } : {}),
              ...(ia.trackCount ? { totalTracks: ia.trackCount } : {}),
              itunesId: String(ia.collectionId),
            },
            create: {
              name: ia.name,
              slug: releaseSlug,
              artistId: artist!.id,
              image: ia.artworkUrl,
              releaseDate: ia.releaseDate,
              totalTracks: ia.trackCount,
              itunesId: String(ia.collectionId),
            },
          }).catch(() => {});
        }));
      }
    }
  }

  // Step 3: Deezer fallback (only if already linked)
  if (!releasesPopulated && artist.deezerIdExt) {
    const deezerId = parseInt(artist.deezerIdExt);
    if (deezerId) {
      const deezerReleases = await getDeezerArtistReleases(deezerId);
      for (let i = 0; i < deezerReleases.length; i += BATCH) {
        await Promise.all(deezerReleases.slice(i, i + BATCH).map((da) => {
          const releaseSlug = makeReleaseSlug(da.title, artist!.name);
          return prisma.release.upsert({
            where: { slug: releaseSlug },
            update: {
              ...(da.cover ? { image: da.cover } : {}),
              ...(da.releaseDate ? { releaseDate: da.releaseDate } : {}),
              ...(da.nbTracks ? { totalTracks: da.nbTracks } : {}),
              ...(da.type ? { releaseType: da.type } : {}),
              deezerIdExt: String(da.id),
              ...(da.link ? { deezerUrl: da.link } : {}),
            },
            create: {
              name: da.title,
              slug: releaseSlug,
              artistId: artist!.id,
              image: da.cover,
              releaseDate: da.releaseDate,
              totalTracks: da.nbTracks,
              releaseType: da.type,
              deezerIdExt: String(da.id),
              ...(da.link ? { deezerUrl: da.link } : {}),
            },
          }).catch(() => {});
        }));
      }
    }
  }

  // --- 4. Top tracks population (Deezer for preview URLs, only if already linked) ---
  if (artist._count.tracks <= 2 && artist.deezerIdExt) {
    const deezerId = parseInt(artist.deezerIdExt);
    if (deezerId) {
      const topTracks = await getDeezerArtistTopTracks(deezerId);
      for (const dt of topTracks) {
        const trackSlug = makeTrackSlug(dt.title, artist.name);
        const existing = await prisma.track.findUnique({ where: { slug: trackSlug } });
        if (!existing) {
          let releaseId: string | null = null;
          if (dt.album) {
            const releaseSlug = makeReleaseSlug(dt.album.title, artist.name);
            const releaseRec = await prisma.release.upsert({
              where: { slug: releaseSlug },
              update: {},
              create: {
                name: dt.album.title,
                slug: releaseSlug,
                artistId: artist.id,
                image: dt.album.cover,
                deezerIdExt: String(dt.album.id),
              },
            }).catch(() => null);
            releaseId = releaseRec?.id ?? null;
          }
          await prisma.track.create({
            data: {
              name: dt.title,
              slug: trackSlug,
              artistId: artist.id,
              releaseId,
              image: dt.album?.cover,
              durationMs: dt.duration * 1000,
              snippetUrl: dt.preview || null,
              deezerIdExt: String(dt.id),
            },
          }).catch(() => {});
        }
      }
    }
  }

  } catch (e) {
    console.error("Artist enrichment error:", e);
  }

  // --- 6. Re-fetch enriched artist ---
  artist = await prisma.artist.findUnique({
    where: { slug },
    include: {
      releases: { select: releaseSelect, orderBy: { releaseDate: "desc" } },
      _count: { select: { tracks: true } },
    },
  });
  if (!artist) {
    return NextResponse.json({ error: "Artist not found" }, { status: 404 });
  }

  return NextResponse.json({ artist });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const artist = await prisma.artist.findUnique({ where: { slug }, select: { id: true } });
  if (!artist) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const trackIds = (await prisma.track.findMany({ where: { artistId: artist.id }, select: { id: true } })).map(t => t.id);
  if (trackIds.length > 0) {
    await prisma.trackArtist.deleteMany({ where: { trackId: { in: trackIds } } }).catch(() => {});
  }
  await prisma.track.deleteMany({ where: { artistId: artist.id } }).catch(() => {});
  await prisma.release.deleteMany({ where: { artistId: artist.id } }).catch(() => {});
  await prisma.artist.delete({ where: { id: artist.id } });
  return NextResponse.json({ deleted: true });
}
