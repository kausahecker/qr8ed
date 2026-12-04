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
    return NextResponse.json({ linked: false });
  }
  const accessToken = token.accessToken;

  const res = await fetch("https://api.spotify.com/v1/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    return NextResponse.json({ linked: false });
  }

  const profile = await res.json();
  const response = NextResponse.json({
    linked: true,
    display_name: profile.display_name,
    image: profile.images?.[0]?.url,
  });
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
