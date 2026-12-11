import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const baseUrl = req.nextUrl.origin;

  const csrfRes = await fetch(`${baseUrl}/api/auth/csrf`);
  const { csrfToken } = await csrfRes.json();
  const cookies = csrfRes.headers.get("set-cookie") ?? "";

  const signinRes = await fetch(`${baseUrl}/api/auth/signin/google`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: cookies,
    },
    body: new URLSearchParams({
      csrfToken,
      callbackUrl: `${baseUrl}/api/auth/mobile-callback`,
    }),
    redirect: "manual",
  });

  const location = signinRes.headers.get("location");
  if (!location) {
    return new NextResponse("Failed to initiate sign-in", { status: 500 });
  }

  const response = NextResponse.redirect(location);
  const setCookies = signinRes.headers.getSetCookie?.() ?? [];
  for (const cookie of setCookies) {
    response.headers.append("set-cookie", cookie);
  }
  return response;
}
