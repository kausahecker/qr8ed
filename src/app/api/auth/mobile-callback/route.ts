import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const sessionToken =
    req.cookies.get("next-auth.session-token")?.value ??
    req.cookies.get("__Secure-next-auth.session-token")?.value;

  if (!sessionToken) {
    return new NextResponse(
      `<!DOCTYPE html>
<html><body style="background:#0a0a0a;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
<p>Authentication failed. Please close this tab and try again.</p>
</body></html>`,
      { status: 401, headers: { "Content-Type": "text/html" } }
    );
  }

  const deepLink = `qr8ed://auth?token=${encodeURIComponent(sessionToken)}`;

  return new NextResponse(
    `<!DOCTYPE html>
<html><head><meta charset="utf-8"/></head>
<body style="background:#0a0a0a;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
<p>Signing you in…</p>
<script>window.location.href=${JSON.stringify(deepLink)};</script>
</body></html>`,
    { status: 200, headers: { "Content-Type": "text/html" } }
  );
}
