import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { getSpotifyToken, applyTokenCookies } from "@/lib/spotify";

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

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const token = await getSpotifyToken();
  if (token.error) {
    return NextResponse.json({ error: "Spotify not linked" }, { status: 400 });
  }
  const accessToken = token.accessToken;

  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const offset = Math.max(0, parseInt(searchParams.get("offset") ?? "0", 10) || 0);
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") ?? "50", 10) || 50));

  // Fetch playlist metadata and tracks in parallel
  const [playlistRes, tracksRes] = await Promise.all([
    offset === 0
      ? fetch(`https://api.spotify.com/v1/playlists/${id}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: "no-store",
        })
      : null,
    fetch(
      `https://api.spotify.com/v1/playlists/${id}/tracks?offset=${offset}&limit=${limit}`,
      { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
    ),
  ]);

  // Always get tracks from the dedicated /tracks endpoint
  let trackItems: Array<Record<string, unknown>> = [];
  let total = 0;
  let tracksStatus = tracksRes.status;
  let tracksError: string | null = null;

  if (tracksRes.ok) {
    const tracksData = await tracksRes.json() as { total: number; items: Array<Record<string, unknown>> };
    trackItems = tracksData.items ?? [];
    total = tracksData.total;
  } else {
    tracksError = await tracksRes.text().catch(() => "");
    // Try /items as fallback
    const itemsRes = await fetch(
      `https://api.spotify.com/v1/playlists/${id}/items?offset=${offset}&limit=${limit}`,
      { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
    );
    tracksStatus = itemsRes.status;
    if (itemsRes.ok) {
      const itemsData = await itemsRes.json() as { total: number; items: Array<Record<string, unknown>> };
      trackItems = itemsData.items ?? [];
      total = itemsData.total;
      tracksError = null;
    } else {
      tracksError = await itemsRes.text().catch(() => "");
    }
  }

  const extracted = extractTracks(trackItems);
  const tracksAvailable = extracted.length > 0;

  if (offset === 0 && playlistRes) {
    if (!playlistRes.ok) {
      const errBody = await playlistRes.text().catch(() => "");
      const response = NextResponse.json(
        { error: "Failed to fetch playlist", status: playlistRes.status, detail: errBody },
        { status: playlistRes.status }
      );
      if (token.refreshed) applyTokenCookies(response, token.refreshed);
      return response;
    }

    const p = await playlistRes.json() as Record<string, unknown>;
    const images = p.images as Array<{ url: string }> | undefined;
    const owner = p.owner as { display_name: string } | undefined;
    const urls = p.external_urls as { spotify: string } | undefined;
    const followers = p.followers as { total: number } | undefined;

    const firstRaw = trackItems[0] ?? null;
    const result = {
      playlist: {
        id: p.id,
        name: p.name,
        description: p.description,
        image: images?.[0]?.url,
        owner: owner?.display_name ?? "",
        url: urls?.spotify,
        followers: followers?.total ?? 0,
      },
      tracks: extracted,
      total,
      tracksAvailable,
      _debug: {
        tracksEndpointStatus: tracksStatus,
        tracksEndpointError: tracksError,
        rawItemCount: trackItems.length,
        extractedCount: extracted.length,
        firstRawKeys: firstRaw ? Object.keys(firstRaw) : null,
        firstRawTrackKeys: firstRaw?.track ? Object.keys(firstRaw.track as Record<string, unknown>) : null,
        firstRawItemKeys: firstRaw?.item ? Object.keys(firstRaw.item as Record<string, unknown>) : null,
      },
    };

    const response = NextResponse.json(result);
    if (token.refreshed) applyTokenCookies(response, token.refreshed);
    return response;
  }

  const result = {
    tracks: extracted,
    total,
  };

  const response = NextResponse.json(result);
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
