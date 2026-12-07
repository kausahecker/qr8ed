import { NextRequest, NextResponse } from "next/server";
import { getClientToken } from "@/lib/spotify-public";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { userId } = await params;

  if (!userId || userId.length > 60) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  const token = await getClientToken();
  const all: any[] = [];
  let offset = 0;
  const limit = 50;

  while (true) {
    const url = `https://api.spotify.com/v1/users/${encodeURIComponent(userId)}/playlists?limit=${limit}&offset=${offset}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const body = await res.text();
      console.error(`Spotify playlists error for ${userId}: ${res.status} ${body}`);
      return NextResponse.json({ error: "User not found or has no public playlists", status: res.status, detail: body }, { status: res.status });
    }
    const data = await res.json();
    all.push(...(data.items ?? []));
    if (!data.next) break;
    offset += limit;
  }

  const playlists = all;

  const items = playlists.map((p: any) => ({
    id: p.id,
    name: p.name,
    image: p.images?.[0]?.url ?? null,
    tracks: p.tracks?.total ?? 0,
    owner: p.owner?.display_name ?? "",
    url: p.external_urls?.spotify ?? null,
  }));

  return NextResponse.json({ playlists: items });
}
