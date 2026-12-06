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

  const res = await fetch(
    "https://api.spotify.com/v1/me/player/recently-played?limit=50",
    { headers: { Authorization: `Bearer ${token.accessToken}` }, cache: "no-store" }
  );

  if (!res.ok) {
    const response = NextResponse.json({ tracks: [] });
    if (token.refreshed) applyTokenCookies(response, token.refreshed);
    return response;
  }

  const data = await res.json();
  const tracks = (data.items ?? []).map((item: {
    played_at: string;
    context?: { type: string; uri: string; external_urls?: { spotify?: string } };
    track: {
      id: string;
      name: string;
      duration_ms: number;
      external_urls: { spotify?: string };
      album: { name: string; images: { url: string }[] };
      artists: { name: string }[];
    };
  }) => ({
    id: item.track.id,
    name: item.track.name,
    artist: item.track.artists.map((a) => a.name).join(", "),
    album: item.track.album.name,
    image: item.track.album.images?.[0]?.url,
    duration_ms: item.track.duration_ms,
    url: item.track.external_urls?.spotify,
    played_at: item.played_at,
    context: item.context ? {
      type: item.context.type,
      id: item.context.uri?.split(":").pop(),
      url: item.context.external_urls?.spotify,
    } : undefined,
  }));

  const response = NextResponse.json({ tracks });
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
