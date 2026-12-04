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
  const accessToken = cookieStore.get("spotify_access_token")?.value;

  if (!accessToken) {
    return NextResponse.json({ playing: false });
  }

  const res = await fetch(
    "https://api.spotify.com/v1/me/player/currently-playing",
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (res.status === 204 || !res.ok) {
    return NextResponse.json({ playing: false });
  }

  const data = await res.json();

  if (!data.is_playing || !data.item) {
    return NextResponse.json({ playing: false });
  }

  return NextResponse.json({
    playing: true,
    name: data.item.name,
    artist: data.item.artists?.map((a: { name: string }) => a.name).join(", "),
    album: data.item.album?.name,
    image: data.item.album?.images?.[0]?.url,
    progress_ms: data.progress_ms,
    duration_ms: data.item.duration_ms,
    url: data.item.external_urls?.spotify,
  });
}
