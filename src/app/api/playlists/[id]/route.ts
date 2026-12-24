import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";
import { getClientToken, getPlaylistFromEmbed, fetchItunesArt } from "@/lib/spotify-public";
import { getYouTubeToken, getYouTubePlaylist, getYouTubePlaylistTracks, type YouTubeTrack } from "@/lib/youtube";

type SpotifyTrack = {
  id: string;
  name: string;
  artists: string;
  release: string;
  image?: string;
  duration_ms: number;
  url?: string;
};

function extractSpotifyTracks(items: Array<Record<string, unknown>>): SpotifyTrack[] {
  return items
    .filter((item) => item.track || item.item)
    .map((item) => {
      const t = (item.track ?? item.item) as Record<string, unknown>;
      const artists = t.artists as Array<{ name: string }> | undefined;
      const album = t.album as { name: string; images: Array<{ url: string }> } | undefined;
      const urls = t.external_urls as { spotify: string } | undefined;
      return {
        id: t.id as string,
        name: t.name as string,
        artists: artists?.map((a) => a.name).join(", ") ?? "",
        release: album?.name ?? "",
        image: album?.images?.[album.images.length > 1 ? 1 : 0]?.url,
        duration_ms: (t.duration_ms as number) ?? 0,
        url: urls?.spotify,
      };
    });
}

async function fetchAllSpotifyTracks(token: string, spotifyId: string): Promise<{ tracks: SpotifyTrack[]; total: number } | null> {
  const firstRes = await fetch(
    `https://api.spotify.com/v1/playlists/${spotifyId}/items?offset=0&limit=100`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );
  if (!firstRes.ok) return null;

  const firstData = await firstRes.json() as { total: number; items: Array<Record<string, unknown>> };
  const total = firstData.total;
  const allItems = [...(firstData.items ?? [])];

  if (total > 100) {
    const pages: number[] = [];
    for (let off = 100; off < total; off += 100) pages.push(off);
    const results = await Promise.all(
      pages.map(async (off) => {
        const res = await fetch(
          `https://api.spotify.com/v1/playlists/${spotifyId}/items?offset=${off}&limit=100`,
          { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
        );
        if (!res.ok) return [];
        const data = await res.json() as { items: Array<Record<string, unknown>> };
        return data.items ?? [];
      })
    );
    for (const items of results) allItems.push(...items);
  }

  return { tracks: extractSpotifyTracks(allItems), total };
}

async function syncSpotifyPlaylist(
  playlistDbId: string,
  spotifyId: string,
  existingItems: Array<{ id: string; spotifyId: string | null; trackName: string; artist: string }>
): Promise<SpotifyTrack[] | null> {
  let token: string;
  try {
    token = await getClientToken();
  } catch {
    return null;
  }

  const [metaRes, tracksResult] = await Promise.all([
    fetch(`https://api.spotify.com/v1/playlists/${spotifyId}?fields=name,description,images,snapshot_id`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }),
    fetchAllSpotifyTracks(token, spotifyId),
  ]);

  if (!tracksResult) return null;

  const spotifyTracks = tracksResult.tracks;
  const existingSpotifyIds = new Set(existingItems.map((t) => t.spotifyId).filter(Boolean));
  const spotifyTrackIds = new Set(spotifyTracks.map((t) => t.id));

  const hasExisting = existingItems.length > 0;
  const sameTracks =
    hasExisting &&
    existingItems.length === spotifyTracks.length &&
    spotifyTracks.every((st, i) => existingItems[i]?.spotifyId === st.id);

  if (sameTracks) {
    if (metaRes.ok) {
      const meta = await metaRes.json() as { name?: string; description?: string; images?: Array<{ url: string }> };
      await prisma.playlist.update({
        where: { id: playlistDbId },
        data: {
          ...(meta.name && { name: meta.name }),
          ...(meta.description !== undefined && { description: meta.description ?? null }),
          ...(meta.images?.[0]?.url && { image: meta.images[0].url }),
        },
      });
    }
    return null;
  }

  const removed = existingItems.filter((t) => t.spotifyId && !spotifyTrackIds.has(t.spotifyId));
  const added = spotifyTracks.filter((t) => !existingSpotifyIds.has(t.id));
  const needsFullRewrite = !hasExisting || removed.length > 0 || added.length > 0 ||
    spotifyTracks.length !== existingItems.length;

  if (needsFullRewrite) {
    await prisma.playlistTrack.deleteMany({ where: { playlistId: playlistDbId } });

    const artResults = await Promise.all(
      spotifyTracks.map((t) => (t.image ? Promise.resolve(t.image) : fetchItunesArt(t.name, t.artists)))
    );

    await prisma.$transaction(
      spotifyTracks.map((t, i) =>
        prisma.playlistTrack.create({
          data: {
            playlistId: playlistDbId,
            trackName: t.name,
            artist: t.artists,
            release: t.release,
            image: artResults[i] ?? null,
            duration: t.duration_ms,
            spotifyId: t.id,
            url: t.url ?? null,
            position: i,
          },
        })
      )
    );

    const metaUpdate: Record<string, unknown> = { tracks: spotifyTracks.length };
    if (metaRes.ok) {
      const meta = await metaRes.json() as { name?: string; description?: string; images?: Array<{ url: string }> };
      if (meta.name) metaUpdate.name = meta.name;
      if (meta.description !== undefined) metaUpdate.description = meta.description ?? null;
      if (meta.images?.[0]?.url) metaUpdate.image = meta.images[0].url;
    }
    await prisma.playlist.update({ where: { id: playlistDbId }, data: metaUpdate });

    return spotifyTracks.map((t, i) => ({ ...t, image: artResults[i] ?? t.image }));
  }

  return null;
}

async function syncYouTubePlaylist(
  playlistDbId: string,
  youtubeId: string,
  userId: string,
  existingItems: Array<{ id: string; youtubeId: string | null; trackName: string; artist: string }>
): Promise<YouTubeTrack[] | null> {
  const token = await getYouTubeToken(userId);
  if (!token) return null;

  const [meta, ytTracks] = await Promise.all([
    getYouTubePlaylist(token.accessToken, youtubeId),
    getYouTubePlaylistTracks(token.accessToken, youtubeId),
  ]);

  if (!ytTracks.length) return null;

  const existingYtIds = new Set(existingItems.map((t) => t.youtubeId).filter(Boolean));
  const ytTrackIds = new Set(ytTracks.map((t) => t.videoId));

  const hasExisting = existingItems.length > 0;
  const sameTracks =
    hasExisting &&
    existingItems.length === ytTracks.length &&
    ytTracks.every((yt, i) => existingItems[i]?.youtubeId === yt.videoId);

  if (sameTracks) {
    if (meta) {
      await prisma.playlist.update({
        where: { id: playlistDbId },
        data: {
          ...(meta.name && { name: meta.name }),
          ...(meta.description !== undefined && { description: meta.description ?? null }),
          ...(meta.image && { image: meta.image }),
        },
      });
    }
    return null;
  }

  const removed = existingItems.filter((t) => t.youtubeId && !ytTrackIds.has(t.youtubeId));
  const added = ytTracks.filter((t) => !existingYtIds.has(t.videoId));
  const needsFullRewrite = !hasExisting || removed.length > 0 || added.length > 0 ||
    ytTracks.length !== existingItems.length;

  if (needsFullRewrite) {
    await prisma.playlistTrack.deleteMany({ where: { playlistId: playlistDbId } });

    await prisma.$transaction(
      ytTracks.map((t, i) =>
        prisma.playlistTrack.create({
          data: {
            playlistId: playlistDbId,
            trackName: t.name,
            artist: t.artists,
            release: t.release,
            image: t.image ?? null,
            duration: t.duration_ms,
            youtubeId: t.videoId,
            url: t.url,
            position: i,
          },
        })
      )
    );

    const metaUpdate: Record<string, unknown> = { tracks: ytTracks.length };
    if (meta) {
      if (meta.name) metaUpdate.name = meta.name;
      if (meta.description !== undefined) metaUpdate.description = meta.description ?? null;
      if (meta.image) metaUpdate.image = meta.image;
    }
    await prisma.playlist.update({ where: { id: playlistDbId }, data: metaUpdate });

    return ytTracks;
  }

  return null;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  let playlist = await prisma.playlist.findUnique({
    where: { id },
    include: {
      items: { orderBy: { position: "asc" } },
      user: { select: { name: true } },
    },
  });

  if (!playlist) {
    playlist = await prisma.playlist.findFirst({
      where: { OR: [{ youtubeId: id }, { spotifyId: id }] },
      include: {
        items: { orderBy: { position: "asc" } },
        user: { select: { name: true } },
      },
    });
  }

  if (!playlist) {
    return NextResponse.json({ error: "Playlist not found" }, { status: 404 });
  }

  const collaborator = await prisma.playlistCollaborator.findUnique({
    where: { playlistId_userId: { playlistId: playlist.id, userId: user.id } },
  });

  if (playlist.userId !== user.id && !playlist.isPublic && !collaborator) {
    return NextResponse.json({ error: "Playlist not found" }, { status: 404 });
  }

  const isOwner = playlist.userId === user.id;
  const isCollaborator = !!collaborator;
  const collaboratorRole = collaborator?.role ?? null;

  const isSpotify = playlist.spotifyId && !playlist.spotifyId.startsWith("local_") && playlist.source === "spotify";

  let tracks = playlist.items.map((t) => ({
    id: t.id,
    name: t.trackName,
    artists: t.artist,
    release: t.release ?? "",
    image: t.image,
    duration_ms: t.duration,
    url: t.url,
    spotifyId: t.spotifyId,
  }));

  const isYouTube = playlist.youtubeId && playlist.source === "youtube";

  if (isSpotify) {
    try {
      const synced = await syncSpotifyPlaylist(
        playlist.id,
        playlist.spotifyId!,
        playlist.items.map((t) => ({ id: t.id, spotifyId: t.spotifyId, trackName: t.trackName, artist: t.artist }))
      );
      if (synced) {
        tracks = synced.map((t) => ({
          id: t.id,
          name: t.name,
          artists: t.artists,
          release: t.release,
          image: t.image ?? null,
          duration_ms: t.duration_ms,
          url: t.url ?? null,
          spotifyId: t.id,
        }));
      }
    } catch {
      // Sync failed — serve stale data
    }
  } else if (isYouTube) {
    try {
      const synced = await syncYouTubePlaylist(
        playlist.id,
        playlist.youtubeId!,
        playlist.userId,
        playlist.items.map((t) => ({ id: t.id, youtubeId: t.youtubeId, trackName: t.trackName, artist: t.artist }))
      );
      if (synced) {
        tracks = synced.map((t) => ({
          id: t.videoId,
          name: t.name,
          artists: t.artists,
          release: t.release,
          image: t.image ?? null,
          duration_ms: t.duration_ms,
          url: t.url,
          spotifyId: null,
        }));
      }
    } catch {
      // Sync failed — serve stale data
    }
  } else if (tracks.length === 0 && playlist.spotifyId && !playlist.spotifyId.startsWith("local_")) {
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
          release: "",
          image: arts[i],
          duration_ms: t.duration_ms,
          url: t.url,
          spotifyId: t.id,
        }));

        await Promise.all(
          tracks.map((t, i) =>
            prisma.playlistTrack.create({
              data: {
                playlistId: playlist.id,
                trackName: t.name,
                artist: t.artists,
                release: "",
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

  const updatedPlaylist = (isSpotify || isYouTube)
    ? await prisma.playlist.findUnique({ where: { id: playlist.id }, select: { name: true, description: true, image: true } })
    : null;

  const collaborators = await prisma.playlistCollaborator.findMany({
    where: { playlistId: playlist.id },
    include: { user: { select: { id: true, name: true, image: true } } },
    orderBy: { joinedAt: "asc" },
  });

  return NextResponse.json({
    playlist: {
      id: playlist.id,
      name: updatedPlaylist?.name ?? playlist.name,
      description: updatedPlaylist?.description ?? playlist.description,
      source: playlist.source,
      spotifyId: playlist.spotifyId,
      youtubeId: playlist.youtubeId,
      image: updatedPlaylist?.image ?? playlist.image,
      owner: playlist.user.name ?? "",
      isPublic: playlist.isPublic,
      isOwner,
      isCollaborator,
      collaboratorRole,
      collaborators: collaborators.map((c) => ({
        userId: c.userId,
        name: c.user.name,
        image: c.user.image,
        role: c.role,
      })),
      tracks: tracks.length,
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
  if (!playlist) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isOwner = playlist.userId === user.id;
  if (!isOwner) {
    const collab = await prisma.playlistCollaborator.findUnique({
      where: { playlistId_userId: { playlistId: id, userId: user.id } },
    });
    if (!collab || collab.role !== "editor") {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  }

  const body = await req.json();
  const updated = await prisma.playlist.update({
    where: { id },
    data: {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.description !== undefined && { description: body.description }),
      ...(body.image !== undefined && { image: body.image }),
      ...(body.isPublic !== undefined && { isPublic: Boolean(body.isPublic) }),
    },
  });

  return NextResponse.json({ playlist: { id: updated.id, name: updated.name } });
}
