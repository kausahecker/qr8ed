import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/login`);
  }

  const params = request.nextUrl.searchParams;

  if (params.get("openid.mode") !== "id_res") {
    return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/?steam=error`);
  }

  // Verify the OpenID response with Steam
  const verifyParams = new URLSearchParams();
  params.forEach((value, key) => verifyParams.set(key, value));
  verifyParams.set("openid.mode", "check_authentication");

  const verifyRes = await fetch("https://steamcommunity.com/openid/login", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: verifyParams.toString(),
  });

  const verifyText = await verifyRes.text();
  if (!verifyText.includes("is_valid:true")) {
    return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/?steam=error`);
  }

  // Extract Steam ID from the claimed_id URL
  const claimedId = params.get("openid.claimed_id");
  const steamId = claimedId?.match(/(\d{17,})$/)?.[1];

  if (!steamId) {
    return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/?steam=error`);
  }

  const cookieStore = await cookies();
  cookieStore.set("steam_id", steamId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });

  return NextResponse.redirect(`${process.env.NEXTAUTH_URL}/?steam=linked`);
}
