import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { getSpotifyToken, applyTokenCookies } from "@/lib/spotify";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const q = request.nextUrl.searchParams.get("q")?.trim();
  if (!q) {
    return NextResponse.json({ tracks: [], artists: [], albums: [] });
  }

  const token = await getSpotifyToken();
  if (token.error) {
    return NextResponse.json({ error: "not_linked" }, { status: 401 });
  }

  const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track,artist,album&limit=10`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token.accessToken}` },
    cache: "no-store",
  });

  if (!res.ok) {
    return NextResponse.json({ tracks: [], artists: [], albums: [] });
  }

  const data = await res.json();

  const tracks = (data.tracks?.items ?? []).map((t: {
    id: string;
    name: string;
    duration_ms: number;
    external_urls: { spotify?: string };
    album: { name: string; images: { url: string }[] };
    artists: { name: string }[];
  }) => ({
    id: t.id,
    name: t.name,
    artist: t.artists.map((a) => a.name).join(", "),
    album: t.album.name,
    image: t.album.images?.[t.album.images.length > 1 ? 1 : 0]?.url,
    duration_ms: t.duration_ms,
    url: t.external_urls?.spotify,
  }));

  const artists = (data.artists?.items ?? []).map((a: {
    id: string;
    name: string;
    images: { url: string }[];
    genres: string[];
    followers: { total: number };
    external_urls: { spotify?: string };
  }) => ({
    id: a.id,
    name: a.name,
    image: a.images?.[a.images.length > 1 ? 1 : 0]?.url,
    genres: a.genres?.slice(0, 3) ?? [],
    followers: a.followers?.total ?? 0,
    url: a.external_urls?.spotify,
  }));

  const albums = (data.albums?.items ?? []).map((a: {
    id: string;
    name: string;
    images: { url: string }[];
    artists: { name: string }[];
    release_date: string;
    total_tracks: number;
    album_type: string;
    external_urls: { spotify?: string };
  }) => ({
    id: a.id,
    name: a.name,
    image: a.images?.[a.images.length > 1 ? 1 : 0]?.url,
    artist: a.artists.map((ar) => ar.name).join(", "),
    releaseDate: a.release_date,
    totalTracks: a.total_tracks,
    type: a.album_type,
    url: a.external_urls?.spotify,
  }));

  const response = NextResponse.json({ tracks, artists, albums });
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
