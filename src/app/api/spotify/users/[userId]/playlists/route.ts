import { NextRequest, NextResponse } from "next/server";
import { getUserPublicPlaylists } from "@/lib/spotify-public";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { userId } = await params;

  if (!userId || userId.length > 60) {
    return NextResponse.json({ error: "Invalid user ID" }, { status: 400 });
  }

  const playlists = await getUserPublicPlaylists(userId);

  if (playlists === null) {
    return NextResponse.json({ error: "User not found or has no public playlists" }, { status: 404 });
  }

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
