import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cookieStore = await cookies();
  const accessToken = cookieStore.get("spotify_access_token")?.value;

  if (!accessToken) {
    return NextResponse.json({ playlists: [], total: 0 });
  }

  const { searchParams } = new URL(request.url);
  const offset = Math.max(0, parseInt(searchParams.get("offset") ?? "0", 10) || 0);
  const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") ?? "12", 10) || 12));

  const res: Response = await fetch(
    `https://api.spotify.com/v1/me/playlists?limit=${limit}&offset=${offset}`,
    { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
  );

  if (!res.ok) {
    return NextResponse.json({ playlists: [], total: 0 });
  }

  const data: {
    items: Array<Record<string, unknown>>;
    total: number;
  } = await res.json();

  const playlists = data.items.map((p) => {
    const images = p.images as Array<{ url: string }> | undefined;
    const tracksField = p.tracks;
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

  const debug = data.items[0] ? {
    tracks_raw: data.items[0].tracks,
    tracks_type: typeof data.items[0].tracks,
  } : null;
  return NextResponse.json({ playlists, total: data.total, _debug: debug });
}
