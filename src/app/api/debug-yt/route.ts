import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth-helpers";
import { getYouTubeToken } from "@/lib/youtube";

export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Not signed in" });

  const token = await getYouTubeToken(user.id);
  if (!token) return NextResponse.json({ error: "No token" });

  const results: Record<string, unknown> = {};

  // 1. Try mine=true (what we currently use)
  const mineRes = await fetch(
    `https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&mine=true&maxResults=50`,
    { headers: { Authorization: `Bearer ${token.accessToken}` }, cache: "no-store" }
  );
  results.mine = mineRes.ok ? await mineRes.json() : { status: mineRes.status, text: await mineRes.text() };

  // 2. Try channel's related playlists (likes, etc.)
  const channelRes = await fetch(
    `https://www.googleapis.com/youtube/v3/channels?part=contentDetails,snippet&mine=true`,
    { headers: { Authorization: `Bearer ${token.accessToken}` }, cache: "no-store" }
  );
  results.channel = channelRes.ok ? await channelRes.json() : { status: channelRes.status, text: await channelRes.text() };

  return NextResponse.json(results);
}
