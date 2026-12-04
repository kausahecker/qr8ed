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
    return NextResponse.json({ playlists: [] });
  }

  const playlists: Array<{
    id: string;
    name: string;
    image?: string;
    tracks: number;
    owner: string;
    url?: string;
  }> = [];

  let nextUrl: string | null = "https://api.spotify.com/v1/me/playlists?limit=50";

  while (nextUrl) {
    const res: Response = await fetch(nextUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) break;

    const data: { items: Array<Record<string, unknown>>; next: string | null } = await res.json();

    for (const p of data.items) {
      const images = p.images as Array<{ url: string }> | undefined;
      const tracks = p.tracks as { total: number } | undefined;
      const owner = p.owner as { display_name: string } | undefined;
      const urls = p.external_urls as { spotify: string } | undefined;
      playlists.push({
        id: p.id as string,
        name: p.name as string,
        image: images?.[0]?.url,
        tracks: tracks?.total ?? 0,
        owner: owner?.display_name ?? "",
        url: urls?.spotify,
      });
    }

    nextUrl = data.next;
  }

  return NextResponse.json({ playlists });
}
