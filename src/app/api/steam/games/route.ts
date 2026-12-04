import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cookieStore = await cookies();
  const steamId = cookieStore.get("steam_id")?.value;

  if (!steamId || !process.env.STEAM_API_KEY) {
    return NextResponse.json({ games: [], total: 0 });
  }

  const params = request.nextUrl.searchParams;
  const offset = parseInt(params.get("offset") || "0");
  const limit = parseInt(params.get("limit") || "18");

  const res = await fetch(
    `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${process.env.STEAM_API_KEY}&steamid=${steamId}&include_appinfo=1&include_played_free_games=1`
  );

  if (!res.ok) {
    return NextResponse.json({ games: [], total: 0 });
  }

  const data = await res.json();
  const allGames = data.response?.games || [];
  const total = data.response?.game_count || allGames.length;

  // Sort by playtime descending
  allGames.sort((a: { playtime_forever: number }, b: { playtime_forever: number }) =>
    b.playtime_forever - a.playtime_forever
  );

  const page = allGames.slice(offset, offset + limit);

  const games = page.map((g: {
    appid: number;
    name: string;
    img_icon_url: string;
    playtime_forever: number;
    playtime_2weeks?: number;
    rtime_last_played?: number;
  }) => ({
    id: g.appid,
    name: g.name,
    image: `https://cdn.akamai.steamstatic.com/steam/apps/${g.appid}/header.jpg`,
    icon: g.img_icon_url
      ? `https://media.steampowered.com/steamcommunity/public/images/apps/${g.appid}/${g.img_icon_url}.jpg`
      : null,
    playtimeForever: g.playtime_forever,
    playtime2Weeks: g.playtime_2weeks || 0,
    lastPlayed: g.rtime_last_played || 0,
    url: `https://store.steampowered.com/app/${g.appid}`,
  }));

  return NextResponse.json({ games, total });
}
