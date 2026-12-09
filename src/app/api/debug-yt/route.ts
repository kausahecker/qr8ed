import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/db";
import { getYouTubeToken, getUserYouTubePlaylists } from "@/lib/youtube";

export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Not signed in" });

  const account = await prisma.account.findFirst({
    where: { userId: user.id, provider: "google" },
    select: { id: true, scope: true, expiresAt: true, accessToken: true, refreshToken: true },
  });

  if (!account) {
    return NextResponse.json({ step: "no_account", message: "No Google account record found. Sign out and back in." });
  }

  const hasToken = !!account.accessToken;
  const hasRefresh = !!account.refreshToken;
  const hasYouTubeScope = account.scope?.includes("youtube") ?? false;
  const expired = account.expiresAt ? account.expiresAt < Math.floor(Date.now() / 1000) : null;

  const token = await getYouTubeToken(user.id);
  if (!token) {
    return NextResponse.json({ step: "no_token", hasToken, hasRefresh, hasYouTubeScope, expired });
  }

  try {
    const playlists = await getUserYouTubePlaylists(token.accessToken);
    return NextResponse.json({ step: "success", hasYouTubeScope, expired, playlistCount: playlists.length, playlists: playlists.map((p) => ({ id: p.id, name: p.name, tracks: p.trackCount })) });
  } catch (e) {
    return NextResponse.json({ step: "api_error", error: String(e), hasYouTubeScope, expired });
  }
}
