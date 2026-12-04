import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/login`);
  }

  const code = request.nextUrl.searchParams.get("code");
  const error = request.nextUrl.searchParams.get("error");

  const cookieStore = await cookies();
  const codeVerifier = cookieStore.get("trakt_code_verifier")?.value;

  if (error || !code || !codeVerifier) {
    return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/?trakt=error`);
  }

  const tokenRes = await fetch("https://api.trakt.tv/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code,
      client_id: process.env.TRAKT_CLIENT_ID!,
      redirect_uri: `${process.env.NEXTAUTH_URL}/api/trakt/callback`,
      grant_type: "authorization_code",
      code_verifier: codeVerifier,
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/?trakt=error`);
  }

  const tokens = await tokenRes.json();

  const response = NextResponse.redirect(
    `${process.env.NEXTAUTH_URL}/?trakt=linked`
  );

  response.cookies.set("trakt_access_token", tokens.access_token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: tokens.expires_in,
    path: "/",
  });
  response.cookies.set("trakt_refresh_token", tokens.refresh_token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });

  response.cookies.delete("trakt_code_verifier");

  return response;
}
