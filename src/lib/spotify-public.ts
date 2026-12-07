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

export async function getUserProfile(userId: string) {
  const token = await getClientToken();
  const res = await fetch(`https://api.spotify.com/v1/users/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return res.json();
}

export async function getUserPublicPlaylists(userId: string) {
  const html = await fetch(`https://open.spotify.com/user/${encodeURIComponent(userId)}`, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Accept: "text/html",
    },
  }).then((r) => (r.ok ? r.text() : null));

  if (!html) return null;

  const playlistIds = new Set<string>();
  const regex = /open\.spotify\.com\/playlist\/([a-zA-Z0-9]+)/g;
  let match;
  while ((match = regex.exec(html)) !== null) {
    playlistIds.add(match[1]);
  }

  const uriRegex = /spotify:playlist:([a-zA-Z0-9]+)/g;
  while ((match = uriRegex.exec(html)) !== null) {
    playlistIds.add(match[1]);
  }

  if (playlistIds.size === 0) return [];

  const token = await getClientToken();
  const results: any[] = [];
  for (const id of playlistIds) {
    const res = await fetch(`https://api.spotify.com/v1/playlists/${id}?fields=id,name,images,tracks(total),owner,external_urls`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      results.push(await res.json());
    }
  }

  return results;
}

export async function getTrackInfo(trackId: string) {
  const token = await getClientToken();
  const res = await fetch(`https://api.spotify.com/v1/tracks/${trackId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return res.json();
}
