import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";
import { getPlaylistFromEmbed, fetchItunesArt } from "@/lib/spotify-public";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const playlist = await prisma.playlist.findUnique({
    where: { id },
    include: {
      items: { orderBy: { position: "asc" } },
      user: { select: { name: true } },
    },
  });

  if (!playlist) {
    return NextResponse.json({ error: "Playlist not found" }, { status: 404 });
  }

  let tracks = playlist.items.map((t) => ({
    id: t.id,
    name: t.trackName,
    artists: t.artist,
    album: t.album ?? "",
    image: t.image,
    duration_ms: t.duration,
    url: t.url,
    spotifyId: t.spotifyId,
  }));

  if (tracks.length === 0 && playlist.spotifyId && !playlist.spotifyId.startsWith("local_")) {
    try {
      const embedData = await getPlaylistFromEmbed(playlist.spotifyId);
      if (embedData && embedData.tracks.length > 0) {
        const arts = await Promise.all(
          embedData.tracks.map((t) => fetchItunesArt(t.name, t.artists))
        );

        tracks = embedData.tracks.map((t, i) => ({
          id: t.id,
          name: t.name,
          artists: t.artists,
          album: "",
          image: arts[i],
          duration_ms: t.duration_ms,
          url: t.url,
          spotifyId: t.id,
        }));

        await Promise.all(
          tracks.map((t, i) =>
            prisma.playlistTrack.create({
              data: {
                playlistId: id,
                trackName: t.name,
                artist: t.artists,
                album: "",
                image: arts[i],
                duration: t.duration_ms,
                spotifyId: t.spotifyId,
                url: t.url,
                position: i,
              },
            })
          )
        );
      }
    } catch {
      // Fall through with empty tracks
    }
  }

  return NextResponse.json({
    playlist: {
      id: playlist.id,
      name: playlist.name,
      description: playlist.description,
      source: playlist.source,
      spotifyId: playlist.spotifyId,
      image: playlist.image,
      owner: playlist.user.name ?? "",
      tracks: playlist.tracks,
    },
    tracks,
    total: tracks.length,
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const playlist = await prisma.playlist.findUnique({ where: { id } });
  if (!playlist || playlist.userId !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const updated = await prisma.playlist.update({
    where: { id },
    data: {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.description !== undefined && { description: body.description }),
      ...(body.image !== undefined && { image: body.image }),
    },
  });

  return NextResponse.json({ playlist: { id: updated.id, name: updated.name } });
}
