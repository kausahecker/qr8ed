import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { getSpotifyToken, applyTokenCookies } from "@/lib/spotify";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const token = await getSpotifyToken();
  if (token.error) {
    return NextResponse.json({ error: "Spotify not linked" }, { status: 400 });
  }
  const accessToken = token.accessToken;
  const { id } = await params;

  const body = await request.json() as { image: string };
  if (!body.image) {
    return NextResponse.json({ error: "Image data is required" }, { status: 400 });
  }

  // Spotify expects raw base64 (no data URI prefix), max 256KB
  let base64 = body.image;
  if (base64.includes(",")) {
    base64 = base64.split(",")[1];
  }

  const byteLength = Math.ceil(base64.length * 3 / 4);
  if (byteLength > 256 * 1024) {
    return NextResponse.json({ error: "Image must be under 256KB" }, { status: 400 });
  }

  const res = await fetch(`https://api.spotify.com/v1/playlists/${id}/images`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "image/jpeg",
    },
    body: base64,
  });

  if (!res.ok) {
    const err = await res.text();
    const response = NextResponse.json(
      { error: "Failed to upload image", detail: err },
      { status: res.status }
    );
    if (token.refreshed) applyTokenCookies(response, token.refreshed);
    return response;
  }

  const response = NextResponse.json({ success: true });
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
