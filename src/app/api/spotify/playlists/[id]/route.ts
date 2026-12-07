import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { getClientToken } from "@/lib/spotify-public";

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
  const tracksAvailable = extracted.length > 0;

  if (offset === 0 && playlistRes) {
    if (!playlistRes.ok) {
      return NextResponse.json(
        { error: "Failed to fetch playlist", status: playlistRes.status },
        { status: playlistRes.status }
      );
    }

    const p = await playlistRes.json() as Record<string, unknown>;
    const images = p.images as Array<{ url: string }> | undefined;
    const owner = p.owner as { display_name: string } | undefined;
    const urls = p.external_urls as { spotify: string } | undefined;
    const followers = p.followers as { total: number } | undefined;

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
      tracks: extracted,
      total,
      tracksAvailable,
    });
  }

  return NextResponse.json({ tracks: extracted, total });
}
