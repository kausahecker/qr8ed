import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/login`);
  }

  const code = request.nextUrl.searchParams.get("code");
  const error = request.nextUrl.searchParams.get("error");

  if (error || !code) {
    return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/?spotify=error`);
  }

  const tokenRes = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(
        `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
      ).toString("base64")}`,
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: `${process.env.NEXTAUTH_URL}/api/spotify/callback`,
    }),
  });

  if (!tokenRes.ok) {
    const errBody = await tokenRes.text().catch(() => "");
    console.error("Spotify token exchange failed:", tokenRes.status, errBody, {
      redirect_uri: `${process.env.NEXTAUTH_URL}/api/spotify/callback`,
    });
    return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/?spotify=error&reason=token_exchange`);
  }

  const tokens = await tokenRes.json() as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
  };

  // Fetch Spotify profile
  const profileRes = await fetch("https://api.spotify.com/v1/me", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const profile = profileRes.ok
    ? (await profileRes.json() as { id: string; display_name?: string; email?: string })
    : null;

  // Persist to database — upsert in case the user record hasn't synced yet
  const dbUser = await prisma.user.upsert({
    where: { email: session.user.email },
    update: {},
    create: {
      email: session.user.email,
      name: session.user.name,
      image: session.user.image,
    },
  });

  {
    const spotifyId = profile?.id ?? `unknown-${dbUser.id}`;
    try {
      // If this spotifyId belongs to a different user (e.g. from a failed "unknown" insert),
      // delete the orphan first so the upsert can proceed
      await prisma.spotifyAccount.deleteMany({
        where: { spotifyId, userId: { not: dbUser.id } },
      });

      await prisma.spotifyAccount.upsert({
        where: { userId: dbUser.id },
        update: {
          spotifyId,
          displayName: profile?.display_name,
          email: profile?.email,
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
        },
        create: {
          userId: dbUser.id,
          spotifyId,
          displayName: profile?.display_name,
          email: profile?.email,
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
        },
      });
    } catch (e) {
      console.error("Failed to save Spotify account:", e, {
        userId: dbUser.id,
        spotifyId,
        profileOk: !!profile,
      });
      return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/?spotify=error`);
    }
  }

  // Also set cookies for backward compatibility / quick access
  const cookieStore = await cookies();
  cookieStore.set("spotify_access_token", tokens.access_token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: tokens.expires_in,
    path: "/",
  });
  cookieStore.set("spotify_refresh_token", tokens.refresh_token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });

  return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/?spotify=linked`);
}
