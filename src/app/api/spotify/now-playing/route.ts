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
    return NextResponse.json({ playing: false });
  }
  const accessToken = token.accessToken!;

  const res = await fetch(
    "https://api.spotify.com/v1/me/player/currently-playing",
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (res.status === 204 || !res.ok) {
    const lastPlayed = await getLastPlayed(accessToken);
    const response = NextResponse.json({ playing: false, ...(lastPlayed && { lastPlayed }) });
    if (token.refreshed) applyTokenCookies(response, token.refreshed);
    return response;
  }

  const data = await res.json();

  if (!data.item) {
    const lastPlayed = await getLastPlayed(accessToken);
    const response = NextResponse.json({ playing: false, ...(lastPlayed && { lastPlayed }) });
    if (token.refreshed) applyTokenCookies(response, token.refreshed);
    return response;
  }

  const paused = !data.is_playing;

  let context: { type: string; name?: string; id?: string; url?: string } | undefined;
  if (data.context) {
    const ctxUri: string = data.context.uri || "";
    const ctxType: string = data.context.type || "";
    const ctxId = ctxUri.split(":").pop() || "";

    if (ctxType === "playlist" && ctxId) {
      try {
        const plRes = await fetch(`https://api.spotify.com/v1/playlists/${ctxId}?fields=name,external_urls`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (plRes.ok) {
          const pl = await plRes.json() as { name: string; external_urls?: { spotify?: string } };
          context = { type: "playlist", name: pl.name, id: ctxId, url: pl.external_urls?.spotify };
        }
      } catch {}
    } else if (ctxType === "album" && ctxId) {
      try {
        const alRes = await fetch(`https://api.spotify.com/v1/albums/${ctxId}?fields=name,external_urls`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (alRes.ok) {
          const al = await alRes.json() as { name: string; external_urls?: { spotify?: string } };
          context = { type: "album", name: al.name, id: ctxId, url: al.external_urls?.spotify };
        }
      } catch {}
    } else if (ctxType === "artist" && ctxId) {
      try {
        const arRes = await fetch(`https://api.spotify.com/v1/artists/${ctxId}?fields=name,external_urls`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (arRes.ok) {
          const ar = await arRes.json() as { name: string; external_urls?: { spotify?: string } };
          context = { type: "artist", name: ar.name, id: ctxId, url: ar.external_urls?.spotify };
        }
      } catch {}
    }
  }

  const response = NextResponse.json({
    playing: !paused,
    paused,
    name: data.item.name,
    artist: data.item.artists?.map((a: { name: string }) => a.name).join(", "),
    album: data.item.album?.name,
    image: data.item.album?.images?.[0]?.url,
    progress_ms: data.progress_ms,
    duration_ms: data.item.duration_ms,
    url: data.item.external_urls?.spotify,
    ...(context && { context }),
  });
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}

async function getLastPlayed(accessToken: string) {
  try {
    const res = await fetch(
      "https://api.spotify.com/v1/me/player/recently-played?limit=1",
      { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const item = data.items?.[0]?.track;
    if (!item) return null;
    return {
      name: item.name,
      artist: item.artists?.map((a: { name: string }) => a.name).join(", "),
      album: item.album?.name,
      image: item.album?.images?.[0]?.url,
      url: item.external_urls?.spotify,
    };
  } catch {
    return null;
  }
}
