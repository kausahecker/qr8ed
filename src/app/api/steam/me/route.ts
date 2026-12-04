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

  const res = await fetch(
    `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${process.env.STEAM_API_KEY}&steamids=${steamId}`
  );

  if (!res.ok) {
    return NextResponse.json({ linked: false });
  }

  const data = await res.json();
  const player = data.response?.players?.[0];

  if (!player) {
    return NextResponse.json({ linked: false });
  }

  return NextResponse.json({
    linked: true,
    display_name: player.personaname,
    image: player.avatarmedium,
  });
}
