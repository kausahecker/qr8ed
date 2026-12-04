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
    return NextResponse.json({ error: "No token" });
  }

  const res = await fetch(
    "https://api.spotify.com/v1/me/playlists?limit=3&offset=0",
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!res.ok) {
    return NextResponse.json({ error: "API error", status: res.status });
  }

  const data = await res.json();
  return NextResponse.json({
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
}
