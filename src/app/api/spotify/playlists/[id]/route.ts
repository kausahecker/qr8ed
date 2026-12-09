import { NextResponse } from "next/server";
import { getClientToken, getEmbedToken, getPlaylistFromEmbed, getTracksInfo, fetchItunesArt } from "@/lib/spotify-public";

type Track = {
  id: string;
  name: string;
  artists: string;
  album: string;
  image?: string;
  duration_ms: number;
  url?: string;
  added_at: string;
};

function extractTracks(items: Array<Record<string, unknown>>): Track[] {
  const results: Track[] = [];
  for (const item of items) {
    const t = (item.track ?? item.item) as Record<string, unknown> | undefined;
    if (!t || !t.id) continue;
    const artists = t.artists as Array<{ name: string }> | undefined;
    const album = t.album as { name: string; images: Array<{ url: string }> } | undefined;
    const urls = t.external_urls as { spotify: string } | undefined;
    results.push({
      id: t.id as string,
      name: t.name as string,
      artists: artists?.map((a) => a.name).join(", ") ?? "",
      album: album?.name ?? "",
      image: album?.images?.[album.images.length > 1 ? 1 : 0]?.url,
      duration_ms: (t.duration_ms as number) ?? 0,
      url: urls?.spotify,
      added_at: (item.added_at as string) ?? "",
    });
  }
  return results;
}

async function backfillMissingArt(tracks: Track[]): Promise<Track[]> {
  const missing = tracks.filter((t) => !t.image);
  if (missing.length === 0) return tracks;

  const results = await Promise.all(
    missing.map((t) => fetchItunesArt(t.name, t.artists))
  );

  const imageMap = new Map<string, string>();
  missing.forEach((t, i) => {
    if (results[i]) imageMap.set(t.id, results[i]!);
  });

  if (imageMap.size === 0) return tracks;
  return tracks.map((t) => (t.image ? t : { ...t, image: imageMap.get(t.id) }));
}

async function fetchAllTracks(token: string, id: string): Promise<{ tracks: Track[]; total: number } | null> {
  const firstRes = await fetch(
    `https://api.spotify.com/v1/playlists/${id}/tracks?offset=0&limit=100`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );
  if (!firstRes.ok) return null;

  const firstData = await firstRes.json() as { total: number; items: Array<Record<string, unknown>> };
  const total = firstData.total;
  const allItems = [...(firstData.items ?? [])];

  if (total > 100) {
    const pages: number[] = [];
    for (let off = 100; off < total; off += 100) pages.push(off);

    const results = await Promise.all(
      pages.map(async (off) => {
        const res = await fetch(
          `https://api.spotify.com/v1/playlists/${id}/tracks?offset=${off}&limit=100`,
          { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
        );
        if (!res.ok) return [];
        const data = await res.json() as { items: Array<Record<string, unknown>> };
        return data.items ?? [];
      })
    );

    for (const items of results) allItems.push(...items);
  }

  return { tracks: extractTracks(allItems), total };
}

async function getTracksToken(): Promise<{ token: string; source: string }> {
  try {
    const token = await getEmbedToken();
    return { token, source: "embed" };
  } catch {
    const token = await getClientToken();
    return { token, source: "client" };
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const offset = Math.max(0, parseInt(searchParams.get("offset") ?? "0", 10) || 0);
  const debug = searchParams.get("debug") === "1";

  const { token: tracksToken, source: tokenSource } = await getTracksToken();

  if (offset > 0) {
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") ?? "50", 10) || 50));
    const tracksRes = await fetch(
      `https://api.spotify.com/v1/playlists/${id}/tracks?offset=${offset}&limit=${limit}`,
      { headers: { Authorization: `Bearer ${tracksToken}` }, cache: "no-store" }
    );
    if (!tracksRes.ok) return NextResponse.json({ tracks: [], total: 0, ...(debug && { _debug: { tokenSource, tracksStatus: tracksRes.status } }) });
    const tracksData = await tracksRes.json() as { total: number; items: Array<Record<string, unknown>> };
    const extracted = extractTracks(tracksData.items ?? []);
    const filled = await backfillMissingArt(extracted);
    return NextResponse.json({ tracks: filled, total: tracksData.total });
  }

  // First request (offset=0): fetch playlist metadata + ALL tracks
  const metaToken = await getClientToken();
  const [playlistRes, allTracksResult] = await Promise.all([
    fetch(`https://api.spotify.com/v1/playlists/${id}`, {
      headers: { Authorization: `Bearer ${metaToken}` },
      cache: "no-store",
    }),
    fetchAllTracks(tracksToken, id),
  ]);

  const tracksAvailable = allTracksResult !== null && allTracksResult.tracks.length > 0;
  const allTracks = allTracksResult?.tracks ?? [];
  const total = allTracksResult?.total ?? 0;
  const debugInfo = debug ? { tokenSource, tracksApiTotal: allTracksResult?.total ?? "null", tracksExtracted: allTracks.length, playlistMetaStatus: playlistRes.status } : undefined;

  if (!playlistRes.ok && playlistRes.status !== 403 && !tracksAvailable) {
    const embedData = await getPlaylistFromEmbed(id);
    if (embedData) {
      const trackMeta = await getTracksInfo(
        embedData.tracks.map((t) => t.id),
        embedData.tracks.map((t) => ({ name: t.name, artists: t.artists }))
      );
      const filled: Track[] = embedData.tracks.map((t) => {
        const meta = trackMeta.get(t.id);
        return {
          id: t.id,
          name: t.name,
          artists: t.artists,
          album: meta?.album ?? "",
          image: meta?.image,
          duration_ms: t.duration_ms,
          url: t.url,
          added_at: "",
        };
      });
      return NextResponse.json({
        playlist: {
          id,
          name: embedData.name,
          description: embedData.description,
          image: embedData.image,
          owner: embedData.owner,
          url: `https://open.spotify.com/playlist/${id}`,
          followers: 0,
        },
        tracks: filled,
        total: embedData.tracks.length,
        tracksAvailable: embedData.tracks.length > 0,
      });
    }
    return NextResponse.json(
      { error: "Failed to fetch playlist", status: playlistRes.status },
      { status: playlistRes.status }
    );
  }

  const p = playlistRes.ok ? await playlistRes.json() as Record<string, unknown> : null;

  if (!tracksAvailable) {
    const embedData = await getPlaylistFromEmbed(id);
    if (embedData && embedData.tracks.length > 0) {
      const trackMeta = await getTracksInfo(
        embedData.tracks.map((t) => t.id),
        embedData.tracks.map((t) => ({ name: t.name, artists: t.artists }))
      );
      const embedTracks = embedData.tracks.map((t) => {
        const meta = trackMeta.get(t.id);
        return {
          id: t.id,
          name: t.name,
          artists: t.artists,
          album: meta?.album ?? "",
          image: meta?.image,
          duration_ms: t.duration_ms,
          url: t.url,
          added_at: "",
        };
      });

      const images = p?.images as Array<{ url: string }> | undefined;
      const owner = p?.owner as { display_name: string } | undefined;
      const urls = p?.external_urls as { spotify: string } | undefined;
      const followers = p?.followers as { total: number } | undefined;

      return NextResponse.json({
        playlist: {
          id: p?.id ?? id,
          name: p?.name ?? embedData.name,
          description: p?.description ?? embedData.description,
          image: images?.[0]?.url ?? embedData.image,
          owner: owner?.display_name ?? embedData.owner,
          url: urls?.spotify ?? `https://open.spotify.com/playlist/${id}`,
          followers: followers?.total ?? 0,
        },
        tracks: embedTracks,
        total: embedTracks.length,
        tracksAvailable: true,
        ...(debugInfo && { _debug: { ...debugInfo, fallback: "embed_no_api_tracks" } }),
      });
    }
  }

  if (!p && !tracksAvailable) {
    return NextResponse.json(
      { error: "Failed to fetch playlist", ...(debugInfo && { _debug: debugInfo }) },
      { status: 404 }
    );
  }

  const images = p?.images as Array<{ url: string }> | undefined;
  const owner = p?.owner as { display_name: string } | undefined;
  const urls = p?.external_urls as { spotify: string } | undefined;
  const followers = p?.followers as { total: number } | undefined;

  const filled = await backfillMissingArt(allTracks);
  return NextResponse.json({
    playlist: {
      id: p?.id ?? id,
      name: p?.name ?? "",
      description: p?.description ?? "",
      image: images?.[0]?.url,
      owner: owner?.display_name ?? "",
      url: urls?.spotify ?? `https://open.spotify.com/playlist/${id}`,
      followers: followers?.total ?? 0,
    },
    tracks: filled,
    total,
    tracksAvailable,
    ...(debugInfo && { _debug: debugInfo }),
  });
}
