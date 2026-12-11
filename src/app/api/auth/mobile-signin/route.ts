import { NextRequest, NextResponse } from "next/server";
import { encode } from "next-auth/jwt";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");

  if (!code) {
    const baseUrl = req.nextUrl.origin;
    const callbackUrl = `${baseUrl}/api/auth/mobile-signin`;
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      redirect_uri: callbackUrl,
      response_type: "code",
      scope: "openid email profile",
      access_type: "offline",
      prompt: "consent",
    });
    return NextResponse.redirect(
      `https://accounts.google.com/o/oauth2/v2/auth?${params}`
    );
  }

  try {
    const baseUrl = req.nextUrl.origin;
    const callbackUrl = `${baseUrl}/api/auth/mobile-signin`;

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: callbackUrl,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      const err = await tokenRes.text();
      console.error("Google token exchange failed:", err);
      return errorPage("Authentication failed. Please try again.");
    }

    const tokens = await tokenRes.json();

    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokens.id_token)}`
    );
    if (!verifyRes.ok) {
      return errorPage("Token verification failed.");
    }

    const payload = await verifyRes.json();
    const { email, name, picture } = payload;

    if (!email) {
      return errorPage("No email found in Google account.");
    }

    const user = await prisma.user.upsert({
      where: { email },
      update: { name, image: picture },
      create: { email, name, image: picture },
    });

    if (tokens.access_token) {
      try {
        await prisma.account.upsert({
          where: {
            provider_providerAccountId: {
              provider: "google",
              providerAccountId: payload.sub,
            },
          },
          update: {
            accessToken: tokens.access_token,
            refreshToken: tokens.refresh_token ?? null,
            expiresAt: tokens.expires_in
              ? Math.floor(Date.now() / 1000) + tokens.expires_in
              : null,
            tokenType: tokens.token_type ?? null,
            scope: tokens.scope ?? null,
          },
          create: {
            userId: user.id,
            provider: "google",
            providerAccountId: payload.sub,
            accessToken: tokens.access_token,
            refreshToken: tokens.refresh_token ?? null,
            expiresAt: tokens.expires_in
              ? Math.floor(Date.now() / 1000) + tokens.expires_in
              : null,
            tokenType: tokens.token_type ?? null,
            scope: tokens.scope ?? null,
          },
        });
      } catch (e) {
        console.error("Failed to upsert account:", e);
      }
    }

    const sessionToken = await encode({
      token: {
        sub: user.id,
        email: user.email,
        name: user.name,
        picture: user.image,
        dbId: user.id,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt: tokens.expires_in
          ? Math.floor(Date.now() / 1000) + tokens.expires_in
          : undefined,
      },
      secret: process.env.NEXTAUTH_SECRET!,
    });

    const deepLink = `qr8ed://auth?token=${encodeURIComponent(sessionToken)}`;

    return new NextResponse(
      `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Success</title></head>
<body style="background:#0a0a0a;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
<p>Signed in! Returning to app…</p>
<script>window.location.href=${JSON.stringify(deepLink)};</script>
</body></html>`,
      { status: 200, headers: { "Content-Type": "text/html" } }
    );
  } catch (e) {
    console.error("mobile-signin error:", e);
    return errorPage("Something went wrong. Please try again.");
  }
}

function errorPage(message: string) {
  return new NextResponse(
    `<!DOCTYPE html>
<html><head><meta charset="utf-8"/><title>Error</title></head>
<body style="background:#0a0a0a;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
<p>${message}</p>
</body></html>`,
    { status: 200, headers: { "Content-Type": "text/html" } }
  );
}
