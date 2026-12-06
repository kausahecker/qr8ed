import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { cookies } from "next/headers";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "no_session", session: null });
  }

  const cookieStore = await cookies();
  const hasAccessToken = !!cookieStore.get("spotify_access_token")?.value;
  const hasRefreshToken = !!cookieStore.get("spotify_refresh_token")?.value;

  let dbUser = null;
  let spotifyAccount = null;
  try {
    dbUser = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { spotifyAccount: true },
    });
    if (dbUser?.spotifyAccount) {
      spotifyAccount = {
        spotifyId: dbUser.spotifyAccount.spotifyId,
        displayName: dbUser.spotifyAccount.displayName,
        email: dbUser.spotifyAccount.email,
        hasAccessToken: !!dbUser.spotifyAccount.accessToken,
        hasRefreshToken: !!dbUser.spotifyAccount.refreshToken,
        expiresAt: dbUser.spotifyAccount.expiresAt,
        isExpired: dbUser.spotifyAccount.expiresAt < new Date(),
      };
    }
  } catch (e) {
    return NextResponse.json({
      error: "db_error",
      message: String(e),
      sessionEmail: session.user.email,
    });
  }

  return NextResponse.json({
    sessionEmail: session.user.email,
    sessionUserId: (session.user as { id?: string }).id,
    dbUserId: dbUser?.id,
    dbUserEmail: dbUser?.email,
    hasSpotifyAccount: !!spotifyAccount,
    spotifyAccount,
    cookies: { hasAccessToken, hasRefreshToken },
    nextauthUrl: process.env.NEXTAUTH_URL,
  });
}
