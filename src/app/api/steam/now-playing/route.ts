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

  if (!steamId) {
    return NextResponse.json({ playing: false });
  }

  // Try official API first
  if (process.env.STEAM_API_KEY) {
    const res = await fetch(
      `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${process.env.STEAM_API_KEY}&steamids=${steamId}`
    );
    if (res.ok) {
      const data = await res.json();
      const player = data.response?.players?.[0];
      if (player?.gameid) {
        const gameId = player.gameid;
        return NextResponse.json({
          playing: true,
          game: player.gameextrainfo || "Unknown Game",
          gameId,
          image: `https://cdn.akamai.steamstatic.com/steam/apps/${gameId}/header.jpg`,
          url: `https://store.steampowered.com/app/${gameId}`,
          profileUrl: player.profileurl,
        });
      }
      return NextResponse.json({ playing: false });
    }
  }

  // Fallback: public profile XML
  try {
    const res = await fetch(
      `https://steamcommunity.com/profiles/${steamId}/?xml=1`
    );
    if (res.ok) {
      const xml = await res.text();
      const state = xml.match(/<onlineState>(.+?)<\/onlineState>/)?.[1];
      if (state === "in-game") {
        const game = xml.match(/<stateMessage><!\[CDATA\[(.+?)\]\]><\/stateMessage>/)?.[1]
          ?.replace(/<[^>]+>/g, "").trim();
        if (game) {
          return NextResponse.json({
            playing: true,
            game,
            profileUrl: `https://steamcommunity.com/profiles/${steamId}`,
          });
        }
      }
    }
  } catch {}

  return NextResponse.json({ playing: false });
}
