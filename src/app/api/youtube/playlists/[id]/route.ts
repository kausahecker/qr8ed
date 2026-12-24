import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth-helpers";
import { getYouTubeToken, getYouTubePlaylist, getYouTubePlaylistTracks } from "@/lib/youtube";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const token = await getYouTubeToken(user.id);
  if (!token) {
    return NextResponse.json({ error: "YouTube not connected" }, { status: 403 });
  }

  const { id } = await params;

  const [playlist, tracks] = await Promise.all([
    getYouTubePlaylist(token.accessToken, id),
    getYouTubePlaylistTracks(token.accessToken, id),
  ]);

  if (!playlist) {
    return NextResponse.json({ error: "Playlist not found" }, { status: 404 });
  }

  return NextResponse.json({
    playlist: {
      id: playlist.id,
      name: playlist.name,
      description: playlist.description,
      image: playlist.image,
      owner: playlist.owner,
      url: `https://music.youtube.com/playlist?list=${playlist.id}`,
      followers: 0,
    },
    tracks: tracks.map((t) => ({
      id: t.videoId,
      name: t.name,
      artists: t.artists,
      release: t.release,
      image: t.image,
      duration_ms: t.duration_ms,
      url: t.url,
    })),
    total: tracks.length,
    tracksAvailable: true,
  });
}
