import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

type TokenResult =
  | { accessToken: string; refreshed?: { access_token: string; expires_in: number; refresh_token?: string }; error?: never }
  | { accessToken?: never; refreshed?: never; error: string };

export async function getSpotifyToken(): Promise<TokenResult> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("spotify_access_token")?.value;
  const refreshToken = cookieStore.get("spotify_refresh_token")?.value;

  // Always resolve the DB user so refreshes update the DB
  const dbResult = await getSpotifyFromDb();

  if (accessToken) {
    return { accessToken };
  }

  // Try cookie refresh token, but always pass userId so DB stays in sync
  if (refreshToken) {
    return refreshAccessToken(refreshToken, dbResult?.userId);
  }

  // Fall back to database
  if (!dbResult) {
    return { error: "not_linked" };
  }

  // If DB token is still valid, use it and set cookies
  if (dbResult.expiresAt > new Date()) {
    cookieStore.set("spotify_access_token", dbResult.accessToken, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: Math.floor((dbResult.expiresAt.getTime() - Date.now()) / 1000),
      path: "/",
    });
    cookieStore.set("spotify_refresh_token", dbResult.refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
    return { accessToken: dbResult.accessToken };
  }

  // Refresh using DB refresh token
  return refreshAccessToken(dbResult.refreshToken, dbResult.userId);
}

async function getSpotifyFromDb() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      console.log("[spotify] getSpotifyFromDb: no session email");
      return null;
    }

    const dbUser = await prisma.user.findUnique({
      where: { email: session.user.email },
      include: { spotifyAccount: true },
    });

    if (!dbUser) {
      console.log("[spotify] getSpotifyFromDb: no DB user for", session.user.email);
      return null;
    }

    if (!dbUser.spotifyAccount) {
      console.log("[spotify] getSpotifyFromDb: user found but no spotifyAccount for", session.user.email);
      return null;
    }

    return {
      ...dbUser.spotifyAccount,
      userId: dbUser.id,
    };
  } catch (e) {
    console.error("[spotify] getSpotifyFromDb error:", e);
    return null;
  }
}

async function refreshAccessToken(refreshToken: string, userId?: string): Promise<TokenResult> {
  const cookieStore = await cookies();

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(
        `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
      ).toString("base64")}`,
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("Spotify token refresh failed:", res.status, errText);
    cookieStore.delete("spotify_refresh_token");
    return { error: "refresh_failed" };
  }

  const data = await res.json() as {
    access_token: string;
    expires_in: number;
    refresh_token?: string;
  };

  // Update cookies
  cookieStore.set("spotify_access_token", data.access_token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: data.expires_in,
    path: "/",
  });

  if (data.refresh_token) {
    cookieStore.set("spotify_refresh_token", data.refresh_token, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }

  // Update database if we know the user
  if (userId) {
    await prisma.spotifyAccount.update({
      where: { userId },
      data: {
        accessToken: data.access_token,
        expiresAt: new Date(Date.now() + data.expires_in * 1000),
        ...(data.refresh_token && { refreshToken: data.refresh_token }),
      },
    }).catch(() => {});
  }

  return { accessToken: data.access_token, refreshed: data };
}

export function applyTokenCookies(response: NextResponse, refreshed: { access_token: string; expires_in: number; refresh_token?: string }) {
  response.cookies.set("spotify_access_token", refreshed.access_token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: refreshed.expires_in,
    path: "/",
  });
  if (refreshed.refresh_token) {
    response.cookies.set("spotify_refresh_token", refreshed.refresh_token, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }
}
