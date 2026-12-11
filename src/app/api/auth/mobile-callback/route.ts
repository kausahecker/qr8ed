import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const sessionToken =
    req.cookies.get("next-auth.session-token")?.value ??
    req.cookies.get("__Secure-next-auth.session-token")?.value;

  if (!sessionToken) {
    return new NextResponse("Authentication failed — no session token found.", {
      status: 401,
    });
  }

  const redirectUrl = `qr8ed://auth?token=${encodeURIComponent(sessionToken)}`;
  return new NextResponse(null, {
    status: 302,
    headers: { Location: redirectUrl },
  });
}
