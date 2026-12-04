import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "No session" });
  }

  const cookieStore = await cookies();
  const steamId = cookieStore.get("steam_id")?.value;
  const hasApiKey = !!process.env.STEAM_API_KEY;

  if (!steamId) {
    return NextResponse.json({
      steamId: null,
      hasApiKey,
      allCookies: cookieStore.getAll().map((c) => c.name),
    });
  }

  let playerData = null;
  if (hasApiKey) {
    try {
      const res = await fetch(
        `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${process.env.STEAM_API_KEY}&steamids=${steamId}`
      );
      playerData = await res.json();
    } catch (e) {
      playerData = { error: String(e) };
    }
  }

  return NextResponse.json({
    steamId,
    hasApiKey,
    playerData,
  });
}
