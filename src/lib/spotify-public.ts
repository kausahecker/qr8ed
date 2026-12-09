let cachedToken: { token: string; expiresAt: number } | null = null;

export async function getClientToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.token;
  }

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(
        `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
      ).toString("base64")}`,
    },
    body: new URLSearchParams({ grant_type: "client_credentials" }),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Client credentials request failed: ${res.status}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1000,
  };
  return cachedToken.token;
}

let cachedEmbedToken: { token: string; expiresAt: number } | null = null;

export async function getEmbedToken(): Promise<string> {
  if (cachedEmbedToken && Date.now() < cachedEmbedToken.expiresAt) {
    return cachedEmbedToken.token;
  }

  const res = await fetch("https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M", {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Embed page fetch failed: ${res.status}`);

  const html = await res.text();
  const tokenMatch = html.match(/"accessToken":"([^"]+)"/);
  if (!tokenMatch) throw new Error("No access token in embed page");

  cachedEmbedToken = {
    token: tokenMatch[1],
    expiresAt: Date.now() + 55 * 60 * 1000,
  };
  return cachedEmbedToken.token;
}

export async function searchPublic(query: string, type: string = "track") {
  const token = await getClientToken();
  const params = new URLSearchParams({ q: query, type, limit: "20" });
  const res = await fetch(`https://api.spotify.com/v1/search?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return res.json();
}

export async function getPublicPlaylist(playlistId: string) {
  const token = await getClientToken();
  const res = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return res.json();
}

export async function getTrackInfo(trackId: string) {
  const token = await getClientToken();
  const res = await fetch(`https://api.spotify.com/v1/tracks/${trackId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return res.json();
}

export async function fetchItunesArt(track: string, artist: string): Promise<string | null> {
  try {
    const cleanTrack = track.replace(/\s*\(.*?\)\s*/g, "").trim();
    const query = `${cleanTrack} ${artist}`;
    const params = new URLSearchParams({ term: query, media: "music", entity: "song", limit: "1" });
    const res = await fetch(`https://itunes.apple.com/search?${params}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { results: { artworkUrl100?: string }[] };
    const art = data.results?.[0]?.artworkUrl100;
    if (!art) return null;
    return art.replace("100x100", "300x300");
  } catch {
    return null;
  }
}

export async function getTracksInfo(trackIds: string[], trackNames?: { name: string; artists: string }[]): Promise<Map<string, { album: string; image?: string }>> {
  const result = new Map<string, { album: string; image?: string }>();
  if (trackIds.length === 0) return result;

  // Use iTunes for album art
  if (trackNames && trackNames.length === trackIds.length) {
    const arts = await Promise.all(
      trackNames.map((t) => fetchItunesArt(t.name, t.artists))
    );
    trackIds.forEach((id, i) => {
      result.set(id, { album: "", image: arts[i] ?? undefined });
    });
  }

  // Fetch album names from Spotify batch API
  try {
    const token = await getClientToken();
    const chunks: string[][] = [];
    for (let i = 0; i < trackIds.length; i += 50) {
      chunks.push(trackIds.slice(i, i + 50));
    }
    await Promise.all(
      chunks.map(async (ids) => {
        try {
          const res = await fetch(
            `https://api.spotify.com/v1/tracks?ids=${ids.join(",")}`,
            { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
          );
          if (!res.ok) return;
          const data = (await res.json()) as {
            tracks: Array<{
              id: string;
              album?: { name: string; images?: Array<{ url: string }> };
            }>;
          };
          for (const t of data.tracks) {
            if (!t) continue;
            const existing = result.get(t.id);
            result.set(t.id, {
              album: t.album?.name ?? existing?.album ?? "",
              image: existing?.image ?? undefined,
            });
          }
        } catch { /* skip */ }
      })
    );
  } catch { /* skip */ }

  return result;
}

export type EmbedTrack = {
  id: string;
  name: string;
  artists: string;
  duration_ms: number;
  uri: string;
  url: string;
};

export type EmbedPlaylistData = {
  name: string;
  description: string;
  image?: string;
  owner: string;
  tracks: EmbedTrack[];
  uri: string;
};

export async function getPlaylistFromEmbed(playlistId: string): Promise<EmbedPlaylistData | null> {
  const res = await fetch(`https://open.spotify.com/embed/playlist/${playlistId}`, {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
    cache: "no-store",
  });
  if (!res.ok) return null;

  const html = await res.text();
  const match = html.match(/__NEXT_DATA__[^>]*>(\{.+?\})\s*<\/script>/);
  if (!match) return null;

  const data = JSON.parse(match[1]) as {
    props: {
      pageProps: {
        state: {
          data: {
            entity: {
              name: string;
              subtitle: string;
              coverArt?: { sources: { url: string }[] };
              trackList: {
                uri: string;
                title: string;
                subtitle: string;
                duration: number;
              }[];
            };
          };
        };
      };
    };
  };

  const entity = data.props?.pageProps?.state?.data?.entity;
  if (!entity) return null;

  return {
    name: entity.name,
    description: "",
    image: entity.coverArt?.sources?.[0]?.url,
    owner: entity.subtitle ?? "",
    uri: `spotify:playlist:${playlistId}`,
    tracks: (entity.trackList ?? []).map((t) => {
      const trackId = t.uri.split(":").pop() ?? "";
      return {
        id: trackId,
        name: t.title,
        artists: t.subtitle.replace(/ /g, " "),
        duration_ms: t.duration,
        uri: t.uri,
        url: `https://open.spotify.com/track/${trackId}`,
      };
    }),
  };
}
