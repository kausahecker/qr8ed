import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";
import { enrichTrack, makeTrackSlug, makeArtistSlug, extractPrimaryArtist, normalizeArtistName } from "@/lib/music-services";

type SnippetItem = {
  trackName: string;
  artistName: string;
  releaseName: string | null;
  image: string | null;
  previewUrl: string;
  waveform: number[];
  slug: string;
  sourceLabel: string;
};

async function resolveTrackPreview(
  trackName: string,
  artistName: string,
  releaseName: string | null,
  image: string | null,
): Promise<SnippetItem | null> {
  const primary = extractPrimaryArtist(artistName);
  const slug = makeTrackSlug(trackName, primary);

  let track = await prisma.track.findUnique({
    where: { slug },
    select: { name: true, slug: true, previewUrl: true, waveform: true, image: true, artist: { select: { name: true } }, release: { select: { name: true } } },
  });

  if (!track) {
    const artistSlug = makeArtistSlug(primary);
    let artist = await prisma.artist.findUnique({ where: { slug: artistSlug } });
    if (!artist) {
      artist = await prisma.artist.create({ data: { name: normalizeArtistName(primary), slug: artistSlug } });
    }
    const enriched = await enrichTrack(trackName, artistName);
    if (!enriched.previewUrl) return null;

    track = await prisma.track.upsert({
      where: { slug },
      update: {},
      create: {
        name: trackName,
        slug,
        artistId: artist.id,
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
      select: { name: true, slug: true, previewUrl: true, waveform: true, image: true, artist: { select: { name: true } }, release: { select: { name: true } } },
    });
  }

  if (!track?.previewUrl) return null;

  return {
    trackName: track.name,
    artistName: track.artist.name,
    releaseName: track.release?.name ?? releaseName,
    image: track.image ?? image,
    previewUrl: track.previewUrl,
    waveform: track.waveform,
    slug: track.slug,
    sourceLabel: "",
  };
}

async function resolveTrackItems(
  items: { name: string; subtitle?: string; image?: string | null; extra?: Record<string, unknown> }[],
): Promise<SnippetItem[]> {
  const results: SnippetItem[] = [];
  for (const item of items) {
    const artist = item.subtitle ?? "";
    const release = (item.extra?.release as string) ?? null;
    const resolved = await resolveTrackPreview(item.name, artist, release, item.image ?? null);
    if (resolved) {
      resolved.sourceLabel = item.name;
      results.push(resolved);
    }
  }
  return results;
}

async function resolveArtistItems(
  items: { id: string; name: string; image?: string | null }[],
): Promise<SnippetItem[]> {
  const results: SnippetItem[] = [];
  for (const item of items) {
    const artist = await prisma.artist.findFirst({
      where: { name: { equals: item.name, mode: "insensitive" } },
      select: { id: true, name: true },
    });
    if (!artist) continue;

    const tracks = await prisma.track.findMany({
      where: { artistId: artist.id, previewUrl: { not: null } },
      select: { name: true, slug: true, previewUrl: true, waveform: true, image: true, artist: { select: { name: true } }, release: { select: { name: true } } },
      take: 20,
    });

    if (tracks.length === 0) {
      const scrobble = await prisma.scrobble.findFirst({
        where: { artist: item.name },
        orderBy: { timestamp: "desc" },
        select: { track: true, image: true },
      });
      if (scrobble) {
        const resolved = await resolveTrackPreview(scrobble.track, item.name, null, scrobble.image);
        if (resolved) {
          resolved.sourceLabel = item.name;
          results.push(resolved);
          continue;
        }
      }
      continue;
    }

    const pick = tracks[Math.floor(Math.random() * tracks.length)];
    if (pick.previewUrl) {
      results.push({
        trackName: pick.name,
        artistName: pick.artist.name,
        releaseName: pick.release?.name ?? null,
        image: pick.image ?? item.image ?? null,
        previewUrl: pick.previewUrl,
        waveform: pick.waveform,
        slug: pick.slug,
        sourceLabel: item.name,
      });
    }
  }
  return results;
}

async function resolveReleaseItems(
  items: { id: string; name: string; subtitle?: string; image?: string | null; slug?: string }[],
): Promise<SnippetItem[]> {
  const results: SnippetItem[] = [];
  for (const item of items) {
    const tracks = await prisma.track.findMany({
      where: { releaseId: item.id, previewUrl: { not: null } },
      select: { name: true, slug: true, previewUrl: true, waveform: true, image: true, artist: { select: { name: true } }, release: { select: { name: true } } },
      take: 20,
    });

    if (tracks.length === 0) continue;
    const pick = tracks[Math.floor(Math.random() * tracks.length)];
    if (pick.previewUrl) {
      results.push({
        trackName: pick.name,
        artistName: pick.artist.name,
        releaseName: pick.release?.name ?? item.name,
        image: pick.image ?? item.image ?? null,
        previewUrl: pick.previewUrl,
        waveform: pick.waveform,
        slug: pick.slug,
        sourceLabel: item.name,
      });
    }
  }
  return results;
}

async function resolveUserItems(
  items: { id: string; name: string; image?: string | null }[],
): Promise<SnippetItem[]> {
  const results: SnippetItem[] = [];
  for (const item of items) {
    const playlists = await prisma.playlist.findMany({
      where: { OR: [{ userId: item.id }, { ownerUserId: item.id }], tracks: { gt: 0 } },
      select: { id: true, name: true },
      take: 10,
    });

    if (playlists.length === 0) {
      const scrobble = await prisma.scrobble.findFirst({
        where: { userId: item.id },
        orderBy: { timestamp: "desc" },
        select: { track: true, artist: true, image: true },
      });
      if (scrobble) {
        const resolved = await resolveTrackPreview(scrobble.track, scrobble.artist, null, scrobble.image);
        if (resolved) {
          resolved.sourceLabel = item.name;
          results.push(resolved);
        }
      }
      continue;
    }

    const playlist = playlists[Math.floor(Math.random() * playlists.length)];
    const playlistTracks = await prisma.playlistTrack.findMany({
      where: { playlistId: playlist.id },
      select: { trackName: true, artist: true, image: true },
      take: 30,
    });

    if (playlistTracks.length === 0) continue;
    const pick = playlistTracks[Math.floor(Math.random() * playlistTracks.length)];
    const resolved = await resolveTrackPreview(pick.trackName, pick.artist, null, pick.image);
    if (resolved) {
      resolved.sourceLabel = `${item.name} · ${playlist.name}`;
      results.push(resolved);
    }
  }
  return results;
}

export async function GET(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const collectionKey = request.nextUrl.searchParams.get("key");
  if (!collectionKey) return NextResponse.json({ error: "Missing key parameter" }, { status: 400 });

  const colRes = await fetch(new URL("/api/collections", request.url), {
    headers: { cookie: request.headers.get("cookie") ?? "" },
  });
  if (!colRes.ok) return NextResponse.json({ error: "Failed to fetch collections" }, { status: 500 });

  const { collections } = await colRes.json();
  const collection = collections?.find((c: { key: string }) => c.key === collectionKey);
  if (!collection || collection.items.length === 0) {
    return NextResponse.json({ error: "Collection not found or empty" }, { status: 404 });
  }

  const entityType = collection.entityTypes[0] ?? collection.items[0]?.type;
  let snippets: SnippetItem[] = [];

  switch (entityType) {
    case "track":
      snippets = await resolveTrackItems(collection.items);
      break;
    case "artist":
      snippets = await resolveArtistItems(collection.items);
      break;
    case "release":
      snippets = await resolveReleaseItems(collection.items);
      break;
    case "user":
      snippets = await resolveUserItems(collection.items);
      break;
    default:
      return NextResponse.json({ error: `Unsupported entity type: ${entityType}` }, { status: 400 });
  }

  return NextResponse.json({
    title: collection.title,
    description: collection.description,
    entityType,
    snippets,
  });
}
