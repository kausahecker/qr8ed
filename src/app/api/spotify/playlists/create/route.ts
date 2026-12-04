import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { getSpotifyToken, applyTokenCookies } from "@/lib/spotify";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const token = await getSpotifyToken();
  if (token.error) {
    return NextResponse.json({ error: "Spotify not linked" }, { status: 400 });
  }
  const accessToken = token.accessToken;

  const body = await request.json() as { name?: string; description?: string; public?: boolean };
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const meRes = await fetch("https://api.spotify.com/v1/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!meRes.ok) {
    return NextResponse.json({ error: "Failed to get user" }, { status: 500 });
  }
  const me = await meRes.json() as { id: string };

  const res = await fetch(
    `https://api.spotify.com/v1/users/${me.id}/playlists`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: body.name.trim(),
        description: body.description?.trim() ?? "",
        public: body.public ?? false,
      }),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    return NextResponse.json({ error: "Failed to create playlist", detail: err }, { status: res.status });
  }

  const playlist = await res.json() as {
    id: string;
    name: string;
    images: Array<{ url: string }>;
    tracks: { total: number };
    owner: { display_name: string };
    external_urls: { spotify: string };
  };

  const response = NextResponse.json({
    id: playlist.id,
    name: playlist.name,
    image: playlist.images?.[0]?.url,
    tracks: playlist.tracks?.total ?? 0,
    owner: playlist.owner?.display_name ?? "",
    url: playlist.external_urls?.spotify,
  });
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
