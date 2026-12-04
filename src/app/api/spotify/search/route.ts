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
    return NextResponse.json({ tracks: [] });
  }

  const token = await getSpotifyToken();
  if (token.error) {
    return NextResponse.json({ error: "not_linked" }, { status: 401 });
  }

  const params = new URLSearchParams({
    q,
    type: "track",
    limit: "20",
  });

  const res = await fetch(
    `https://api.spotify.com/v1/search?${params}`,
    { headers: { Authorization: `Bearer ${token.accessToken}` }, cache: "no-store" }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("Spotify search failed:", res.status, errText);
    console.error("Search URL:", `https://api.spotify.com/v1/search?${params}`);
    console.error("Token prefix:", token.accessToken?.substring(0, 10));
    return NextResponse.json({ tracks: [], error: `spotify_${res.status}`, detail: errText });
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
    image: t.album.images?.[0]?.url,
    duration_ms: t.duration_ms,
    url: t.external_urls?.spotify,
  }));

  const response = NextResponse.json({ tracks });
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
