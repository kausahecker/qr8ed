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
  const token = await getClientToken();
  const all: any[] = [];
  let offset = 0;
  const limit = 50;

  while (true) {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    const res = await fetch(`https://api.spotify.com/v1/users/${encodeURIComponent(userId)}/playlists?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      console.error(`Spotify user playlists ${userId}: ${res.status} ${await res.text()}`);
      return null;
    }
    const data = await res.json();
    all.push(...(data.items ?? []));
    if (!data.next) break;
    offset += limit;
  }

  return all;
}

export async function getTrackInfo(trackId: string) {
  const token = await getClientToken();
  const res = await fetch(`https://api.spotify.com/v1/tracks/${trackId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return res.json();
}
