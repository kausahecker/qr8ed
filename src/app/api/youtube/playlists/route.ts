import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth-helpers";
import { getYouTubeToken, getUserYouTubePlaylists } from "@/lib/youtube";

export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const token = await getYouTubeToken(user.id);
  if (!token) {
    return NextResponse.json({ error: "YouTube not connected", connected: false }, { status: 403 });
  }

  const playlists = await getUserYouTubePlaylists(token.accessToken);
  return NextResponse.json({ playlists, connected: true });
}
