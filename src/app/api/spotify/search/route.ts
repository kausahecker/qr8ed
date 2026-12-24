import { NextRequest, NextResponse } from "next/server";
import { getClientToken } from "@/lib/spotify-public";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();
  if (!q) {
    return NextResponse.json({ tracks: [], artists: [], releases: [], playlists: [] });
  }

  const token = await getClientToken();
  const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track,artist,album,playlist&limit=10`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!res.ok) {
    return NextResponse.json({ tracks: [], artists: [], releases: [], playlists: [] });
  }

  const data = await res.json();

  const tracks = (data.tracks?.items ?? []).filter(Boolean).map((t: {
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
    release: t.album.name,
    image: t.album.images?.[t.album.images.length > 1 ? 1 : 0]?.url,
    duration_ms: t.duration_ms,
    url: t.external_urls?.spotify,
  }));

  const artists = (data.artists?.items ?? []).filter(Boolean).map((a: {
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

  const releases = (data.albums?.items ?? []).filter(Boolean).map((a: {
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

  const playlists = (data.playlists?.items ?? []).filter(Boolean).map((p: {
    id: string;
    name: string;
    images: { url: string }[];
    owner: { display_name: string };
    tracks: { total: number };
    external_urls: { spotify?: string };
  }) => ({
    id: p.id,
    name: p.name,
    image: p.images?.[0]?.url,
    owner: p.owner?.display_name ?? "",
    totalTracks: p.tracks?.total ?? 0,
    url: p.external_urls?.spotify,
  }));

  return NextResponse.json({ tracks, artists, releases, playlists });
}
