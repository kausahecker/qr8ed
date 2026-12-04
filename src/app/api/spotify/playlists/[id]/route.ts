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

  const [playlistRes, tracksRes] = await Promise.all([
    offset === 0
      ? fetch(`https://api.spotify.com/v1/playlists/${id}?fields=id,name,description,images,owner(display_name),external_urls,followers(total)`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        })
      : null,
    fetch(
      `https://api.spotify.com/v1/playlists/${id}/tracks?offset=${offset}&limit=${limit}&fields=total,items(added_at,track(id,name,artists(name),album(name,images),duration_ms,external_urls))`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    ),
  ]);

  if (!tracksRes.ok) {
    const errBody = await tracksRes.text().catch(() => "");
    return NextResponse.json(
      { error: "Failed to fetch playlist", status: tracksRes.status, detail: errBody },
      { status: tracksRes.status }
    );
  }

  const tracksData = await tracksRes.json() as {
    total: number;
    items: Array<{
      added_at: string;
      track: {
        id: string;
        name: string;
        artists: Array<{ name: string }>;
        album: { name: string; images: Array<{ url: string }> };
        duration_ms: number;
        external_urls: { spotify: string };
      } | null;
    }>;
  };

  const tracks: Track[] = tracksData.items
    .filter((item) => item.track)
    .map((item) => ({
      id: item.track!.id,
      name: item.track!.name,
      artists: item.track!.artists.map((a) => a.name).join(", "),
      album: item.track!.album?.name ?? "",
      image: item.track!.album?.images?.[item.track!.album.images.length > 1 ? 1 : 0]?.url,
      duration_ms: item.track!.duration_ms,
      url: item.track!.external_urls?.spotify,
      added_at: item.added_at,
    }));

  const result: Record<string, unknown> = { tracks, total: tracksData.total };

  if (playlistRes?.ok) {
    const p = await playlistRes.json() as Record<string, unknown>;
    const images = p.images as Array<{ url: string }> | undefined;
    const owner = p.owner as { display_name: string } | undefined;
    const urls = p.external_urls as { spotify: string } | undefined;
    const followers = p.followers as { total: number } | undefined;
    result.playlist = {
      id: p.id,
      name: p.name,
      description: p.description,
      image: images?.[0]?.url,
      owner: owner?.display_name ?? "",
      url: urls?.spotify,
      followers: followers?.total ?? 0,
    };
  }

  const response = NextResponse.json(result);
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
