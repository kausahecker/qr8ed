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
  const steamId = cookieStore.get("steam_id")?.value;

  if (!steamId || !process.env.STEAM_API_KEY) {
    return NextResponse.json({ playing: false });
  }

  const res = await fetch(
    `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${process.env.STEAM_API_KEY}&steamids=${steamId}`
  );

  if (!res.ok) {
    return NextResponse.json({ playing: false });
  }

  const data = await res.json();
  const player = data.response?.players?.[0];

  if (!player?.gameid) {
    return NextResponse.json({ playing: false });
  }

  const gameId = player.gameid;
  const gameName = player.gameextrainfo || "Unknown Game";
  const headerImage = `https://cdn.akamai.steamstatic.com/steam/apps/${gameId}/header.jpg`;
  const storeUrl = `https://store.steampowered.com/app/${gameId}`;

  return NextResponse.json({
    playing: true,
    game: gameName,
    gameId,
    image: headerImage,
    url: storeUrl,
    profileUrl: player.profileurl,
  });
}
