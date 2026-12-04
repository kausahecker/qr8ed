import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cookieStore = await cookies();
  const accessToken = cookieStore.get("trakt_access_token")?.value;

  if (!accessToken) {
    return NextResponse.json({ linked: false });
  }

  const res = await fetch("https://api.trakt.tv/users/me", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "trakt-api-version": "2",
      "trakt-api-key": process.env.TRAKT_CLIENT_ID!,
      "Content-Type": "application/json",
    },
  });

  if (!res.ok) {
    return NextResponse.json({ linked: false });
  }

  const profile = await res.json();
  return NextResponse.json({
    linked: true,
    username: profile.username,
    image: profile.images?.avatar?.full,
  });
}
