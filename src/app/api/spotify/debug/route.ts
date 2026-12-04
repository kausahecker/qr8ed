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
    return NextResponse.json({ error: "No token", reason: token.error });
  }
  const accessToken = token.accessToken;

  const { searchParams } = new URL(request.url);
  const playlistId = searchParams.get("playlist") ?? "004S3UfIgIr193TQYaYmaS";

  const results: Record<string, unknown> = { token_refreshed: !!token.refreshed };

  const playlistRes = await fetch(
    `https://api.spotify.com/v1/playlists/${playlistId}`,
    { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
  );
  results.playlist_status = playlistRes.status;
  if (!playlistRes.ok) {
    results.playlist_error = await playlistRes.text().catch(() => "");
  } else {
    const pData = await playlistRes.json();
    results.playlist_keys = Object.keys(pData);
    results.playlist_name = pData.name;
    results.playlist_tracks_key = pData.tracks ? "tracks" : pData.items ? "items" : "neither";
    const tracksObj = pData.tracks ?? pData.items;
    if (tracksObj && typeof tracksObj === "object") {
      results.playlist_tracks_keys = Object.keys(tracksObj);
      results.playlist_tracks_total = tracksObj.total;
      results.playlist_tracks_first_item = tracksObj.items?.[0] ? Object.keys(tracksObj.items[0]) : null;
    }
  }

  const tracksRes = await fetch(
    `https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=2&offset=0`,
    { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
  );
  results.tracks_endpoint_status = tracksRes.status;
  if (!tracksRes.ok) {
    results.tracks_endpoint_error = await tracksRes.text().catch(() => "");
  } else {
    const tData = await tracksRes.json();
    results.tracks_endpoint_keys = Object.keys(tData);
    results.tracks_endpoint_total = tData.total;
  }

  const itemsRes = await fetch(
    `https://api.spotify.com/v1/playlists/${playlistId}/items?limit=2&offset=0`,
    { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
  );
  results.items_endpoint_status = itemsRes.status;
  if (!itemsRes.ok) {
    results.items_endpoint_error = await itemsRes.text().catch(() => "");
  } else {
    const iData = await itemsRes.json();
    results.items_endpoint_keys = Object.keys(iData);
    results.items_endpoint_total = iData.total;
    if (iData.items?.[0]) {
      results.items_first_keys = Object.keys(iData.items[0]);
      const firstTrack = iData.items[0].track;
      if (firstTrack) results.items_first_track_keys = Object.keys(firstTrack);
    }
  }

  const response = NextResponse.json(results);
  if (token.refreshed) applyTokenCookies(response, token.refreshed);
  return response;
}
