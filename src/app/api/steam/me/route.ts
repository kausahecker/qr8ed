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
    return NextResponse.json({ linked: false });
  }

  if (process.env.STEAM_API_KEY) {
    const res = await fetch(
      `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${process.env.STEAM_API_KEY}&steamids=${steamId}`
    );
    if (res.ok) {
      const data = await res.json();
      const player = data.response?.players?.[0];
      if (player) {
        return NextResponse.json({
          linked: true,
          display_name: player.personaname,
          image: player.avatarmedium,
          steam_id: steamId,
        });
      }
    }
  }

  // Fallback: public profile XML (no API key needed)
  try {
    const res = await fetch(
      `https://steamcommunity.com/profiles/${steamId}/?xml=1`
    );
    if (res.ok) {
      const xml = await res.text();
      const name = xml.match(/<steamID><!\[CDATA\[(.+?)\]\]><\/steamID>/)?.[1];
      const avatar = xml.match(/<avatarMedium><!\[CDATA\[(.+?)\]\]><\/avatarMedium>/)?.[1];
      if (name) {
        return NextResponse.json({
          linked: true,
          display_name: name,
          image: avatar || undefined,
          steam_id: steamId,
        });
      }
    }
  } catch {}

  return NextResponse.json({
    linked: true,
    display_name: "Steam User",
    steam_id: steamId,
  });
}
