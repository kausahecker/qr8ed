import { prisma } from "@/lib/db";

const YOUTUBE_API = "https://www.googleapis.com/youtube/v3";

type YouTubeToken = { accessToken: string; refreshToken: string | null; expiresAt: number | null };

export async function getYouTubeToken(userId: string): Promise<YouTubeToken | null> {
  const account = await prisma.account.findFirst({
    where: { userId, provider: "google" },
    select: { accessToken: true, refreshToken: true, expiresAt: true },
  });
  if (!account?.accessToken) return null;

  const now = Math.floor(Date.now() / 1000);
  if (account.expiresAt && account.expiresAt < now - 60 && account.refreshToken) {
    const refreshed = await refreshGoogleToken(account.refreshToken);
    if (refreshed) {
      await prisma.account.updateMany({
        where: { userId, provider: "google" },
        data: {
          accessToken: refreshed.access_token,
          expiresAt: Math.floor(Date.now() / 1000) + refreshed.expires_in,
        },
      });
      return { accessToken: refreshed.access_token, refreshToken: account.refreshToken, expiresAt: Math.floor(Date.now() / 1000) + refreshed.expires_in };
    }
  }

  return { accessToken: account.accessToken, refreshToken: account.refreshToken, expiresAt: account.expiresAt };
}

async function refreshGoogleToken(refreshToken: string): Promise<{ access_token: string; expires_in: number } | null> {
  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export type YouTubePlaylistInfo = {
  id: string;
  name: string;
  description: string;
  image?: string;
  owner: string;
  trackCount: number;
};

export type YouTubeTrack = {
  id: string;
  videoId: string;
  name: string;
  artists: string;
  release: string;
  image?: string;
  duration_ms: number;
  url: string;
};

export async function getYouTubePlaylist(token: string, playlistId: string): Promise<YouTubePlaylistInfo | null> {
  const res = await fetch(
    `${YOUTUBE_API}/playlists?part=snippet,contentDetails&id=${playlistId}&key=${process.env.YOUTUBE_API_KEY ?? ""}`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );
  if (!res.ok) return null;
  const data = await res.json();
  const item = data.items?.[0];
  if (!item) return null;

  return {
    id: item.id,
    name: item.snippet.title,
    description: item.snippet.description ?? "",
    image: item.snippet.thumbnails?.high?.url ?? item.snippet.thumbnails?.medium?.url ?? item.snippet.thumbnails?.default?.url,
    owner: item.snippet.channelTitle ?? "",
    trackCount: item.contentDetails?.itemCount ?? 0,
  };
}

export async function getYouTubePlaylistTracks(token: string, playlistId: string): Promise<YouTubeTrack[]> {
  const allTracks: YouTubeTrack[] = [];
  let pageToken: string | undefined;

  do {
    const url = new URL(`${YOUTUBE_API}/playlistItems`);
    url.searchParams.set("part", "snippet,contentDetails");
    url.searchParams.set("playlistId", playlistId);
    url.searchParams.set("maxResults", "50");
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) break;

    const data = await res.json();
    const items = data.items ?? [];

    for (const item of items) {
      const snippet = item.snippet;
      if (!snippet?.resourceId?.videoId) continue;
      if (snippet.title === "Deleted video" || snippet.title === "Private video") continue;

      const videoId = snippet.resourceId.videoId;
      const { title, artist } = parseYouTubeMusicTitle(snippet.title, snippet.videoOwnerChannelTitle ?? "");

      allTracks.push({
        id: videoId,
        videoId,
        name: title,
        artists: artist,
        release: "",
        image: snippet.thumbnails?.high?.url ?? snippet.thumbnails?.medium?.url ?? snippet.thumbnails?.default?.url,
        duration_ms: 0,
        url: `https://music.youtube.com/watch?v=${videoId}`,
      });
    }

    pageToken = data.nextPageToken;
  } while (pageToken);

  return allTracks;
}

export async function getUserYouTubePlaylists(token: string): Promise<YouTubePlaylistInfo[]> {
  const playlists: YouTubePlaylistInfo[] = [];
  let pageToken: string | undefined;

  do {
    const url = new URL(`${YOUTUBE_API}/playlists`);
    url.searchParams.set("part", "snippet,contentDetails");
    url.searchParams.set("mine", "true");
    url.searchParams.set("maxResults", "50");
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) break;

    const data = await res.json();
    for (const item of data.items ?? []) {
      playlists.push({
        id: item.id,
        name: item.snippet.title,
        description: item.snippet.description ?? "",
        image: item.snippet.thumbnails?.high?.url ?? item.snippet.thumbnails?.medium?.url,
        owner: item.snippet.channelTitle ?? "",
        trackCount: item.contentDetails?.itemCount ?? 0,
      });
    }

    pageToken = data.nextPageToken;
  } while (pageToken);

  return playlists;
}

function parseYouTubeMusicTitle(title: string, channelTitle: string): { title: string; artist: string } {
  const topicSuffix = " - Topic";
  const isTopic = channelTitle.endsWith(topicSuffix);
  const artist = isTopic
    ? channelTitle.slice(0, -topicSuffix.length)
    : channelTitle;

  if (isTopic) {
    return { title, artist };
  }

  // Strip common YouTube suffixes before parsing
  const cleaned = title
    .replace(/\s*\((?:official\s*(?:music\s*)?video|official\s*audio|official\s*lyric\s*video|lyrics?|audio|visuali[sz]er|mv|hd|hq|4k)\)\s*/gi, "")
    .replace(/\s*\[(?:official\s*(?:music\s*)?video|official\s*audio|official\s*lyric\s*video|lyrics?|audio|visuali[sz]er|mv|hd|hq|4k)\]\s*/gi, "")
    .trim();

  const separators = [" - ", " – ", " — ", " | "];
  for (const sep of separators) {
    const idx = cleaned.indexOf(sep);
    if (idx > 0) {
      const left = cleaned.slice(0, idx).trim();
      const right = cleaned.slice(idx + sep.length).trim();

      // If the right side matches the channel name, it's "Song - Artist" format
      const channelNorm = artist.toLowerCase().replace(/\s+/g, "");
      const rightNorm = right.toLowerCase().replace(/\s+/g, "");
      const leftNorm = left.toLowerCase().replace(/\s+/g, "");

      if (rightNorm === channelNorm || right.toLowerCase().includes(artist.toLowerCase())) {
        return { title: left, artist: right };
      }
      if (leftNorm === channelNorm || left.toLowerCase().includes(artist.toLowerCase())) {
        return { title: right, artist: left };
      }

      // Default: assume "Artist - Song" (most common on YouTube)
      return { title: right, artist: left };
    }
  }

  return { title: cleaned || title, artist };
}

export function extractYouTubePlaylistId(input: string): string | null {
  const trimmed = input.trim();

  const urlMatch = trimmed.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  if (urlMatch) return urlMatch[1];

  const musicMatch = trimmed.match(/music\.youtube\.com\/playlist\?list=([a-zA-Z0-9_-]+)/);
  if (musicMatch) return musicMatch[1];

  if (/^[A-Z][A-Za-z0-9_-]{10,}$/.test(trimmed)) return trimmed;

  return null;
}
