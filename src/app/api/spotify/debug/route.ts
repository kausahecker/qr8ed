import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { getSpotifyToken, applyTokenCookies } from "@/lib/spotify";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const token = await getSpotifyToken();
  if (token.error) {
    return NextResponse.json({ error: "No token", reason: token.error });
  }
  const accessToken = token.accessToken;

  const res = await fetch(
    "https://api.spotify.com/v1/me/playlists?limit=3&offset=0",
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return NextResponse.json({ error: "API error", status: res.status, detail: errText });
  }

  const data = await res.json();
  const response = NextResponse.json({
    token_refreshed: !!token.refreshed,
    raw_items: data.items?.map((p: Record<string, unknown>) => {
      const tracksField = p.tracks;
      let parsed = 0;
      if (typeof tracksField === "number") {
        parsed = tracksField;
      } else if (tracksField && typeof tracksField === "object") {
        parsed = (tracksField as { total?: number }).total ?? 0;
      }
      return {
        name: p.name,
        tracks_raw: JSON.stringify(p.tracks),
        tracks_type: typeof p.tracks,
        tracks_parsed: parsed,
      };
    }),
  });
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
