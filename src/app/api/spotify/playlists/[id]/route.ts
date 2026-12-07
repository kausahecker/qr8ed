import { NextResponse } from "next/server";
import { getClientToken, getPlaylistFromEmbed, getTracksInfo } from "@/lib/spotify-public";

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
  return items
    .filter((item) => item.track || item.item)
    .map((item) => {
      const t = (item.track ?? item.item) as Record<string, unknown>;
      const artists = t.artists as Array<{ name: string }> | undefined;
      const album = t.album as { name: string; images: Array<{ url: string }> } | undefined;
      const urls = t.external_urls as { spotify: string } | undefined;
      return {
        id: t.id as string,
        name: t.name as string,
        artists: artists?.map((a) => a.name).join(", ") ?? "",
        album: album?.name ?? "",
        image: album?.images?.[album.images.length > 1 ? 1 : 0]?.url,
        duration_ms: (t.duration_ms as number) ?? 0,
        url: urls?.spotify,
        added_at: (item.added_at as string) ?? "",
      };
    });
}

async function fetchItunesArt(track: string, artist: string): Promise<string | null> {
  try {
    const cleanTrack = track.replace(/\s*\(.*?\)\s*/g, "").trim();
    const query = `${cleanTrack} ${artist}`;
    const params = new URLSearchParams({ term: query, media: "music", entity: "song", limit: "1" });
    const res = await fetch(`https://itunes.apple.com/search?${params}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { results: { artworkUrl100?: string }[] };
    const art = data.results?.[0]?.artworkUrl100;
    if (!art) return null;
    return art.replace("100x100", "300x300");
  } catch {
    return null;
  }
}

async function backfillMissingArt(tracks: Track[]): Promise<Track[]> {
  const missing = tracks.filter((t) => !t.image);
  if (missing.length === 0) return tracks;

  const imageMap = new Map<string, string>();

  // Try Spotify batch endpoint first
  const withId = missing.filter((t) => t.id);
  if (withId.length > 0) {
    try {
      const token = await getClientToken();
      const chunks: string[][] = [];
      for (let i = 0; i < withId.length; i += 50) {
        chunks.push(withId.slice(i, i + 50).map((t) => t.id));
      }
      await Promise.all(
        chunks.map(async (ids) => {
          try {
            const res = await fetch(
              `https://api.spotify.com/v1/tracks?ids=${ids.join(",")}`,
              { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
            );
            if (!res.ok) return;
            const data = (await res.json()) as {
              tracks: Array<{
                id: string;
                album?: { images?: Array<{ url: string }> };
              }>;
            };
            for (const t of data.tracks) {
              if (!t?.album?.images?.length) continue;
              const imgs = t.album.images;
              imageMap.set(t.id, imgs[imgs.length > 1 ? 1 : 0].url);
            }
          } catch { /* skip */ }
        })
      );
    } catch { /* token or fetch failed */ }
  }

  // Fall back to iTunes for any still missing
  const stillMissing = missing.filter((t) => !imageMap.has(t.id));
  if (stillMissing.length > 0) {
    const results = await Promise.all(
      stillMissing.map((t) => fetchItunesArt(t.name, t.artists))
    );
    stillMissing.forEach((t, i) => {
      if (results[i]) imageMap.set(t.id, results[i]!);
    });
  }

  if (imageMap.size === 0) return tracks;
  return tracks.map((t) => (t.image ? t : { ...t, image: imageMap.get(t.id) }));
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const token = await getClientToken();
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const offset = Math.max(0, parseInt(searchParams.get("offset") ?? "0", 10) || 0);
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") ?? "50", 10) || 50));

  const [playlistRes, tracksRes] = await Promise.all([
    offset === 0
      ? fetch(`https://api.spotify.com/v1/playlists/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        })
      : null,
    fetch(
      `https://api.spotify.com/v1/playlists/${id}/tracks?offset=${offset}&limit=${limit}`,
      { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
    ),
  ]);

  let trackItems: Array<Record<string, unknown>> = [];
  let total = 0;

  if (tracksRes.ok) {
    const tracksData = await tracksRes.json() as { total: number; items: Array<Record<string, unknown>> };
    trackItems = tracksData.items ?? [];
    total = tracksData.total;
  }

  const extracted = extractTracks(trackItems);
  let tracksAvailable = extracted.length > 0;

  if (offset === 0 && playlistRes) {
    if (!playlistRes.ok && playlistRes.status !== 403) {
      // Try embed scraping as fallback for any non-403 error
      const embedData = await getPlaylistFromEmbed(id);
      if (embedData) {
        const trackMeta = await getTracksInfo(embedData.tracks.map((t) => t.id));
        const embedTrkList: Track[] = embedData.tracks.map((t) => {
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
        const filled = await backfillMissingArt(embedTrkList);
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

    // If API returned data but no tracks (403 on tracks endpoint), use embed scraping
    if (!tracksAvailable) {
      const embedData = await getPlaylistFromEmbed(id);
      if (embedData && embedData.tracks.length > 0) {
        const trackMeta = await getTracksInfo(embedData.tracks.map((t) => t.id));
        const embedTracks = await backfillMissingArt(embedData.tracks.map((t) => {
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
        }));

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
        });
      }
    }

    if (!p) {
      return NextResponse.json(
        { error: "Failed to fetch playlist" },
        { status: 404 }
      );
    }

    const images = p.images as Array<{ url: string }> | undefined;
    const owner = p.owner as { display_name: string } | undefined;
    const urls = p.external_urls as { spotify: string } | undefined;
    const followers = p.followers as { total: number } | undefined;

    const filled = await backfillMissingArt(extracted);
    return NextResponse.json({
      playlist: {
        id: p.id,
        name: p.name,
        description: p.description,
        image: images?.[0]?.url,
        owner: owner?.display_name ?? "",
        url: urls?.spotify,
        followers: followers?.total ?? 0,
      },
      tracks: filled,
      total,
      tracksAvailable,
    });
  }

  // For paginated requests (offset > 0), embed doesn't support pagination
  // but all tracks come in one shot from embed, so this case is rare
  const filled = await backfillMissingArt(extracted);
  return NextResponse.json({ tracks: filled, total });
}
