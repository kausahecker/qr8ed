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
    return NextResponse.json({ error: "No token", reason: token.error });
  }
  const accessToken = token.accessToken;

  const res = await fetch(
    "https://api.spotify.com/v1/me/playlists?limit=3&offset=0",
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return NextResponse.json({ error: "API error", status: res.status, detail: errText });
  }

  const data = await res.json();
  const firstItem = data.items?.[0];
  const response = NextResponse.json({
    token_refreshed: !!token.refreshed,
    first_item_keys: firstItem ? Object.keys(firstItem) : null,
    first_item_raw: firstItem ? JSON.parse(JSON.stringify(firstItem)) : null,
  });
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
