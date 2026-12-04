import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { getSpotifyToken, applyTokenCookies } from "@/lib/spotify";

export async function POST(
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

  const body = await request.json() as { uris: string[] };
  if (!body.uris?.length) {
    return NextResponse.json({ error: "Track URIs are required" }, { status: 400 });
  }

  const res = await fetch(`https://api.spotify.com/v1/playlists/${id}/tracks`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ uris: body.uris }),
  });

  if (!res.ok) {
    const err = await res.text();
    const response = NextResponse.json(
      { error: "Failed to add tracks", detail: err },
      { status: res.status }
    );
    if (token.refreshed) applyTokenCookies(response, token.refreshed);
    return response;
  }

  const data = await res.json() as { snapshot_id: string };
  const response = NextResponse.json({ success: true, snapshot_id: data.snapshot_id });
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}

export async function DELETE(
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

  const body = await request.json() as { uris: string[] };
  if (!body.uris?.length) {
    return NextResponse.json({ error: "Track URIs are required" }, { status: 400 });
  }

  const res = await fetch(`https://api.spotify.com/v1/playlists/${id}/tracks`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ tracks: body.uris.map((uri) => ({ uri })) }),
  });

  if (!res.ok) {
    const err = await res.text();
    const response = NextResponse.json(
      { error: "Failed to remove tracks", detail: err },
      { status: res.status }
    );
    if (token.refreshed) applyTokenCookies(response, token.refreshed);
    return response;
  }

  const data = await res.json() as { snapshot_id: string };
  const response = NextResponse.json({ success: true, snapshot_id: data.snapshot_id });
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
