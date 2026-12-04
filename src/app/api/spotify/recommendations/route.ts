import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { getSpotifyToken, applyTokenCookies } from "@/lib/spotify";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const token = await getSpotifyToken();
  if (token.error) {
    return NextResponse.json({ error: "not_linked" }, { status: 401 });
  }

  const topRes = await fetch(
    "https://api.spotify.com/v1/me/top/tracks?limit=5&time_range=short_term",
    { headers: { Authorization: `Bearer ${token.accessToken}` }, cache: "no-store" }
  );

  let seedTrackIds: string[] = [];
  if (topRes.ok) {
    const topData = await topRes.json();
    seedTrackIds = (topData.items ?? []).map((t: { id: string }) => t.id);
  }

  if (seedTrackIds.length === 0) {
    const medRes = await fetch(
      "https://api.spotify.com/v1/me/top/tracks?limit=5&time_range=medium_term",
      { headers: { Authorization: `Bearer ${token.accessToken}` }, cache: "no-store" }
    );
    if (medRes.ok) {
      const medData = await medRes.json();
      seedTrackIds = (medData.items ?? []).map((t: { id: string }) => t.id);
    }
  }

  if (seedTrackIds.length === 0) {
    return NextResponse.json({ tracks: [], seeds: [] });
  }

  const params = new URLSearchParams({
    seed_tracks: seedTrackIds.join(","),
    limit: "20",
  });

  const recRes = await fetch(
    `https://api.spotify.com/v1/recommendations?${params}`,
    { headers: { Authorization: `Bearer ${token.accessToken}` }, cache: "no-store" }
  );

  if (!recRes.ok) {
    const response = NextResponse.json({ tracks: [], seeds: [] });
    if (token.refreshed) applyTokenCookies(response, token.refreshed);
    return response;
  }

  const recData = await recRes.json();
  const tracks = (recData.tracks ?? []).map((t: {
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
