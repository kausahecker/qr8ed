import { NextRequest, NextResponse } from "next/server";
import { getClientToken } from "@/lib/spotify-public";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();
  const type = request.nextUrl.searchParams.get("type") ?? "track";
  const limit = Math.min(parseInt(request.nextUrl.searchParams.get("limit") ?? "10", 10) || 10, 20);

  if (!q) return NextResponse.json({ results: [] });

  const spotifyType = type === "release" ? "album" : type;
  const token = await getClientToken();
  const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=${spotifyType}&limit=${limit}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!res.ok) return NextResponse.json({ results: [] });

  const data = await res.json();

  let results: { id: string; name: string; image?: string; artist?: string }[] = [];

  if (type === "track") {
    results = (data.tracks?.items ?? []).filter(Boolean).map((t: Record<string, unknown>) => ({
      id: (t as { id: string }).id,
      name: (t as { name: string }).name,
      image: ((t as { album: { images: { url: string }[] } }).album?.images?.[1] ?? (t as { album: { images: { url: string }[] } }).album?.images?.[0])?.url,
      artist: ((t as { artists: { name: string }[] }).artists ?? []).map((a: { name: string }) => a.name).join(", "),
    }));
  } else if (type === "artist") {
    results = (data.artists?.items ?? []).filter(Boolean).map((a: Record<string, unknown>) => ({
      id: (a as { id: string }).id,
      name: (a as { name: string }).name,
      image: ((a as { images: { url: string }[] }).images?.[1] ?? (a as { images: { url: string }[] }).images?.[0])?.url,
    }));
  } else if (type === "release") {
    results = (data.albums?.items ?? []).filter(Boolean).map((a: Record<string, unknown>) => ({
      id: (a as { id: string }).id,
      name: (a as { name: string }).name,
      image: ((a as { images: { url: string }[] }).images?.[1] ?? (a as { images: { url: string }[] }).images?.[0])?.url,
      artist: ((a as { artists: { name: string }[] }).artists ?? []).map((ar: { name: string }) => ar.name).join(", "),
    }));
  } else if (type === "playlist") {
    results = (data.playlists?.items ?? []).filter(Boolean).map((p: Record<string, unknown>) => ({
      id: (p as { id: string }).id,
      name: (p as { name: string }).name,
      image: (p as { images: { url: string }[] }).images?.[0]?.url,
      artist: ((p as { owner: { display_name: string } }).owner?.display_name) ?? "",
    }));
  }

  return NextResponse.json({ results });
}
