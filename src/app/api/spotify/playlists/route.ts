import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { getSpotifyToken, applyTokenCookies } from "@/lib/spotify";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const token = await getSpotifyToken();
  if (token.error) {
    return NextResponse.json({ playlists: [], total: 0 });
  }
  const accessToken = token.accessToken;

  const { searchParams } = new URL(request.url);
  const clientOffset = Math.max(0, parseInt(searchParams.get("offset") ?? "0", 10) || 0);
  const clientLimit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") ?? "50", 10) || 50));

  const meRes = await fetch("https://api.spotify.com/v1/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const meData = meRes.ok ? (await meRes.json() as { id: string }) : null;
  const userId = meData?.id;

  const allOwned: Array<Record<string, unknown>> = [];
  let spotifyOffset = 0;
  let spotifyTotal = 1;

  while (spotifyOffset < spotifyTotal) {
    const res = await fetch(
      `https://api.spotify.com/v1/me/playlists?limit=50&offset=${spotifyOffset}`,
      { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
    );
    if (!res.ok) break;
    const data: { items: Array<Record<string, unknown>>; total: number } = await res.json();
    spotifyTotal = data.total;
    for (const p of data.items) {
      if (!userId) {
        allOwned.push(p);
      } else {
        const owner = p.owner as { id?: string } | undefined;
        if (owner?.id === userId) allOwned.push(p);
      }
    }
    spotifyOffset += data.items.length;
    if (data.items.length === 0) break;
  }

  const sliced = allOwned.slice(clientOffset, clientOffset + clientLimit);

  const playlists = sliced.map((p) => {
    const images = p.images as Array<{ url: string }> | undefined;
    const tracksField = p.tracks ?? p.items;
    let trackCount = 0;
    if (typeof tracksField === "number") {
      trackCount = tracksField;
    } else if (tracksField && typeof tracksField === "object") {
      trackCount = (tracksField as { total?: number }).total ?? 0;
    }
    const owner = p.owner as { display_name: string } | undefined;
    const urls = p.external_urls as { spotify: string } | undefined;
    return {
      id: p.id as string,
      name: p.name as string,
      image: images?.[0]?.url,
      tracks: trackCount,
      owner: owner?.display_name ?? "",
      url: urls?.spotify,
    };
  });

  const response = NextResponse.json({ playlists, total: allOwned.length });
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
