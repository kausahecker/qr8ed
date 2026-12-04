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
  const offset = Math.max(0, parseInt(searchParams.get("offset") ?? "0", 10) || 0);
  const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") ?? "12", 10) || 12));

  // Fetch current user profile and playlists in parallel
  const [meRes, res] = await Promise.all([
    fetch("https://api.spotify.com/v1/me", {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }),
    fetch(
      `https://api.spotify.com/v1/me/playlists?limit=${limit}&offset=${offset}`,
      { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
    ),
  ]);

  if (!res.ok) {
    return NextResponse.json({ playlists: [], total: 0 });
  }

  const meData = meRes.ok ? (await meRes.json() as { id: string }) : null;
  const userId = meData?.id;

  const data: {
    items: Array<Record<string, unknown>>;
    total: number;
  } = await res.json();

  const playlists = data.items
    .filter((p) => {
      if (!userId) return true;
      const owner = p.owner as { id?: string } | undefined;
      return owner?.id === userId;
    })
    .map((p) => {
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

  const response = NextResponse.json({ playlists, total: playlists.length });
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
