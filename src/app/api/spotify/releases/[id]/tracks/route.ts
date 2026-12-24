import { NextResponse } from "next/server";
import { getClientToken } from "@/lib/spotify-public";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const token = await getClientToken();
  const { id } = await params;

  const releaseRes = await fetch(`https://api.spotify.com/v1/albums/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!releaseRes.ok) {
    return NextResponse.json({ tracks: [], release: null });
  }

  const release = await releaseRes.json();
  const releaseImage =
    release.images?.[release.images.length > 1 ? 1 : 0]?.url ?? null;

  const tracks = (release.tracks?.items ?? []).map(
    (t: {
      id: string;
      name: string;
      duration_ms: number;
      external_urls: { spotify?: string };
      artists: { name: string }[];
    }) => ({
      id: t.id,
      name: t.name,
      artist: t.artists.map((a) => a.name).join(", "),
      release: release.name,
      image: releaseImage,
      duration_ms: t.duration_ms,
      url: t.external_urls?.spotify,
    })
  );

  return NextResponse.json({
    tracks,
    release: {
      id: release.id,
      name: release.name,
      image: releaseImage,
      artist: release.artists?.map((a: { name: string }) => a.name).join(", "),
    },
  });
}
