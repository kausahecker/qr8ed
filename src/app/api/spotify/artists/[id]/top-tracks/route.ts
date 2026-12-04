import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { getSpotifyToken, applyTokenCookies } from "@/lib/spotify";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const token = await getSpotifyToken();
  if (token.error) {
    return NextResponse.json({ error: "not_linked" }, { status: 401 });
  }

  const { id } = await params;
  const res = await fetch(
    `https://api.spotify.com/v1/artists/${id}/top-tracks?market=US`,
    {
      headers: { Authorization: `Bearer ${token.accessToken}` },
      cache: "no-store",
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    console.error("Spotify top-tracks error:", res.status, errText);
    const response = NextResponse.json({ tracks: [], error: `Spotify ${res.status}` });
    if (token.refreshed) applyTokenCookies(response, token.refreshed);
    return response;
  }

  const data = await res.json();
  console.log("Spotify top-tracks response keys:", Object.keys(data), "track count:", data.tracks?.length ?? 0);
  const tracks = (data.tracks ?? []).map(
    (t: {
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
    })
  );

  const response = NextResponse.json({ tracks });
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
