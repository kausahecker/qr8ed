import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { getClientToken } from "@/lib/spotify-public";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const token = await getClientToken();
  const { id } = await params;

  const albumRes = await fetch(`https://api.spotify.com/v1/albums/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!albumRes.ok) {
    return NextResponse.json({ tracks: [], album: null });
  }

  const album = await albumRes.json();
  const albumImage =
    album.images?.[album.images.length > 1 ? 1 : 0]?.url ?? null;

  const tracks = (album.tracks?.items ?? []).map(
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
      album: album.name,
      image: albumImage,
      duration_ms: t.duration_ms,
      url: t.external_urls?.spotify,
    })
  );

  return NextResponse.json({
    tracks,
    album: {
      id: album.id,
      name: album.name,
      image: albumImage,
      artist: album.artists?.map((a: { name: string }) => a.name).join(", "),
    },
  });
}
