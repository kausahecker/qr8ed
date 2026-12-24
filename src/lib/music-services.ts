export function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 200);
  return slug || "unknown";
}

export function makeTrackSlug(track: string, artist: string): string {
  return slugify(`${extractPrimaryArtist(artist)}-${track}`);
}

export function makeReleaseSlug(release: string, artist: string): string {
  return slugify(`${extractPrimaryArtist(artist)}-${release}`);
}

export function extractPrimaryArtist(name: string): string {
  return name
    .split(/\s*(?:&(?!\s*the\b)|,|\bfeat\.?\b|\bft\.?\b|\bfeaturing\b)\s*/i)[0]
    .trim();
}

export function makeArtistSlug(artist: string): string {
  return slugify(extractPrimaryArtist(artist));
}

export function normalizeArtistName(name: string): string {
  if (name === name.toLowerCase()) {
    return name.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return name;
}

// --- Spotify (client credentials — no user auth needed) ---

const SPOTIFY_CLIENT_ID = process.env.SPOTIFY_CLIENT_ID;
const SPOTIFY_CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET;

let spotifyToken: string | null = null;
let spotifyTokenExpiry = 0;

async function getSpotifyToken(): Promise<string | null> {
  if (!SPOTIFY_CLIENT_ID || !SPOTIFY_CLIENT_SECRET) return null;
  if (spotifyToken && Date.now() < spotifyTokenExpiry) return spotifyToken;
  try {
    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString("base64")}`,
      },
      body: "grant_type=client_credentials",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access_token: string; expires_in: number };
    spotifyToken = data.access_token;
    spotifyTokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
    return spotifyToken;
  } catch {
    return null;
  }
}

async function spotifyFetch(path: string, retries = 1): Promise<unknown | null> {
  const token = await getSpotifyToken();
  if (!token) return null;
  try {
    const res = await fetch(`https://api.spotify.com/v1${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 429 && retries > 0) {
      const retryAfter = Math.min(parseInt(res.headers.get("Retry-After") || "1", 10), 3);
      await new Promise((r) => setTimeout(r, retryAfter * 1000));
      return spotifyFetch(path, retries - 1);
    }
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error(`[spotifyFetch] ${res.status} ${res.statusText} for ${path.slice(0, 100)} body: ${body.slice(0, 300)}`);
      return null;
    }
    return await res.json();
  } catch (e) {
    console.error(`[spotifyFetch] error for ${path.slice(0, 100)}:`, e);
    return null;
  }
}

export async function searchSpotifyTrack(
  track: string,
  artist: string
): Promise<{
  id: string | null;
  name: string | null;
  url: string | null;
  snippetUrl: string | null;
  image: string | null;
  releaseId: string | null;
  releaseUrl: string | null;
  releaseName: string | null;
  releaseImage: string | null;
  releaseDate: string | null;
  releaseTotalTracks: number | null;
  artistId: string | null;
  artistUrl: string | null;
  artistImage: string | null;
  artists: { id: string; name: string; url: string }[];
  durationMs: number | null;
}> {
  type SpotifyTrackSearchResult = {
    tracks?: { items?: { id: string; name: string; external_urls: { spotify: string }; preview_url: string | null; duration_ms: number; album: { id: string; external_urls: { spotify: string }; name: string; images: { url: string; width: number }[]; release_date: string; total_tracks: number }; artists: { id: string; name: string; external_urls: { spotify: string }; images?: { url: string; width: number }[] }[] }[] };
  };
  const empty = { id: null, name: null, url: null, snippetUrl: null, image: null, releaseId: null, releaseUrl: null, releaseName: null, releaseImage: null, releaseDate: null, releaseTotalTracks: null, artistId: null, artistUrl: null, artistImage: null, artists: [], durationMs: null };

  const JUNK_PATTERNS = /karaoke|tribute|originally performed|cover version|made famous|in the style of|instrumental version.*karaoke/i;

  function pickBestTrack(items: NonNullable<NonNullable<SpotifyTrackSearchResult["tracks"]>["items"]>, artistHint: string) {
    if (items.length === 0) return null;
    const lowerArtist = artistHint.toLowerCase();
    const scored = items.map((item) => {
      let score = 0;
      const trackArtists = item.artists.map((a) => a.name.toLowerCase());
      if (trackArtists.some((a) => a === lowerArtist)) score += 10;
      else if (trackArtists.some((a) => a.includes(lowerArtist) || lowerArtist.includes(a))) score += 2;
      if (JUNK_PATTERNS.test(item.name) || trackArtists.some((a) => JUNK_PATTERNS.test(a))) score -= 20;
      if (JUNK_PATTERNS.test(item.album?.name ?? "")) score -= 15;
      return { item, score };
    });
    scored.sort((a, b) => b.score - a.score);
    if (scored[0].score < -10) return null;
    return scored[0].item;
  }

  // Try structured search first
  const q = artist
    ? encodeURIComponent(`track:${track} artist:${artist}`)
    : encodeURIComponent(`track:${track}`);
  let data = (await spotifyFetch(`/search?q=${q}&type=track&limit=10`)) as SpotifyTrackSearchResult | null;
  let t = pickBestTrack(data?.tracks?.items ?? [], artist);

  // Fall back to free-text search
  if (!t) {
    const freeQ = encodeURIComponent(artist ? `${track} ${artist}` : track);
    data = (await spotifyFetch(`/search?q=${freeQ}&type=track&limit=10`)) as SpotifyTrackSearchResult | null;
    t = pickBestTrack(data?.tracks?.items ?? [], artist);
  }

  if (!t) return empty;
  const releaseImages = t.album?.images ?? [];
  const bestAlbumImage = releaseImages.sort((a, b) => (b.width || 0) - (a.width || 0))[0]?.url ?? null;
  const artists = t.artists ?? [];
  return {
    id: t.id,
    name: t.name ?? null,
    url: t.external_urls?.spotify ?? null,
    snippetUrl: t.preview_url ?? null,
    image: bestAlbumImage,
    releaseId: t.album?.id ?? null,
    releaseUrl: t.album?.external_urls?.spotify ?? null,
    releaseName: t.album?.name ?? null,
    releaseImage: bestAlbumImage,
    releaseDate: t.album?.release_date ?? null,
    releaseTotalTracks: t.album?.total_tracks ?? null,
    artistId: artists[0]?.id ?? null,
    artistUrl: artists[0]?.external_urls?.spotify ?? null,
    artistImage: null,
    artists: artists.map((a) => ({ id: a.id, name: a.name, url: a.external_urls?.spotify ?? "" })),
    durationMs: t.duration_ms ?? null,
  };
}

export async function searchSpotifyArtist(
  artistName: string
): Promise<{
  id: string | null;
  url: string | null;
  image: string | null;
  imageLarge: string | null;
  genres: string[];
  followers: number;
  popularity: number;
}> {
  const empty = { id: null, url: null, image: null, imageLarge: null, genres: [], followers: 0, popularity: 0 };
  const q = encodeURIComponent(artistName);
  const data = (await spotifyFetch(`/search?q=${q}&type=artist&limit=5`)) as {
    artists?: { items?: { id: string; external_urls: { spotify: string }; images: { url: string; width: number }[]; genres: string[]; followers: { total: number }; popularity: number; name: string }[] };
  } | null;
  const items = data?.artists?.items;
  if (!items || items.length === 0) return empty;
  const a = items.find((i) => i.name.toLowerCase() === artistName.toLowerCase()) ?? items[0];
  const images = a.images ?? [];
  const sorted = [...images].sort((x, y) => (y.width || 0) - (x.width || 0));
  return {
    id: a.id,
    url: a.external_urls?.spotify ?? null,
    image: sorted.find((i) => (i.width || 0) <= 320)?.url ?? sorted[sorted.length - 1]?.url ?? null,
    imageLarge: sorted[0]?.url ?? null,
    genres: a.genres ?? [],
    followers: a.followers?.total ?? 0,
    popularity: a.popularity ?? 0,
  };
}

export async function searchSpotifyRelease(
  releaseName: string,
  artistName: string
): Promise<{
  id: string | null;
  url: string | null;
  image: string | null;
  releaseDate: string | null;
  totalTracks: number | null;
  releaseType: string | null;
  artists: { id: string; name: string; url: string }[];
}> {
  type SpotifyReleaseSearchResult = {
    albums?: { items?: { id: string; external_urls: { spotify: string }; images: { url: string; width: number }[]; release_date: string; total_tracks: number; album_type: string; artists: { id: string; name: string; external_urls: { spotify: string } }[] }[] };
  };
  const empty = { id: null, url: null, image: null, releaseDate: null, totalTracks: null, releaseType: null, artists: [] };

  type ReleaseItem = NonNullable<NonNullable<SpotifyReleaseSearchResult["albums"]>["items"]>[number];
  function pickBestRelease(items: ReleaseItem[], artistHint: string): ReleaseItem | null {
    if (!items.length) return null;
    if (!artistHint) return items[0];
    const lower = artistHint.toLowerCase().trim();
    // Prefer exact artist match
    const exact = items.find(a => a.artists.some(ar => ar.name.toLowerCase().trim() === lower));
    if (exact) return exact;
    return null;
  }

  // Try structured search first
  const q = artistName
    ? encodeURIComponent(`album:${releaseName} artist:${artistName}`)
    : encodeURIComponent(`album:${releaseName}`);
  let data = (await spotifyFetch(`/search?q=${q}&type=album&limit=10`)) as SpotifyReleaseSearchResult | null;
  let al = pickBestRelease(data?.albums?.items ?? [], artistName);

  // Fall back to free-text search if structured search found nothing
  if (!al) {
    const freeQ = encodeURIComponent(artistName ? `${releaseName} ${artistName}` : releaseName);
    data = (await spotifyFetch(`/search?q=${freeQ}&type=album&limit=10`)) as SpotifyReleaseSearchResult | null;
    al = pickBestRelease(data?.albums?.items ?? [], artistName);
  }

  // Last resort: return first result if no artist hint
  if (!al && !artistName) {
    al = data?.albums?.items?.[0] ?? null;
  }

  if (!al) return empty;
  const bestImage = (al.images ?? []).sort((a, b) => (b.width || 0) - (a.width || 0))[0]?.url ?? null;
  return {
    id: al.id,
    url: al.external_urls?.spotify ?? null,
    image: bestImage,
    releaseDate: al.release_date ?? null,
    totalTracks: al.total_tracks ?? null,
    releaseType: al.album_type ?? null,
    artists: (al.artists ?? []).map((a) => ({ id: a.id, name: a.name, url: a.external_urls?.spotify ?? "" })),
  };
}

export async function getSpotifyArtist(spotifyId: string): Promise<{
  id: string;
  url: string;
  image: string | null;
  imageLarge: string | null;
  genres: string[];
  followers: number;
  popularity: number;
} | null> {
  const data = (await spotifyFetch(`/artists/${spotifyId}`)) as {
    id: string; external_urls: { spotify: string }; images: { url: string; width: number }[]; genres: string[]; followers: { total: number }; popularity: number;
  } | null;
  if (!data) return null;
  const images = data.images ?? [];
  const sorted = [...images].sort((x, y) => (y.width || 0) - (x.width || 0));
  return {
    id: data.id,
    url: data.external_urls?.spotify ?? "",
    image: sorted.find((i) => (i.width || 0) <= 320)?.url ?? sorted[sorted.length - 1]?.url ?? null,
    imageLarge: sorted[0]?.url ?? null,
    genres: data.genres ?? [],
    followers: data.followers?.total ?? 0,
    popularity: data.popularity ?? 0,
  };
}

export async function getSpotifyArtistReleases(spotifyId: string): Promise<
  { id: string; name: string; url: string; image: string | null; releaseDate: string; totalTracks: number; releaseType: string }[]
> {
  type SpotifyReleaseItem = { id: string; name: string; external_urls: { spotify: string }; images: { url: string; width: number }[]; release_date: string; total_tracks: number; album_type: string; artists: { id: string }[] };
  type SpotifyReleasesResponse = { items?: SpotifyReleaseItem[]; next?: string | null; total?: number };

  const allItems: SpotifyReleaseItem[] = [];
  let url: string | null = `/artists/${spotifyId}/albums?include_groups=album%2Csingle%2Ccompilation`;

  while (url) {
    const data = (await spotifyFetch(url)) as SpotifyReleasesResponse | null;
    if (!data?.items) break;
    allItems.push(...data.items);
    // Spotify returns full URL in `next`, extract the path
    if (data.next) {
      try { url = new URL(data.next).pathname.replace("/v1", "") + "?" + new URL(data.next).searchParams.toString(); } catch { url = null; }
    } else {
      url = null;
    }
  }

  return allItems
    .map((a) => ({
      id: a.id,
      name: a.name,
      url: a.external_urls?.spotify ?? "",
      image: (a.images ?? []).sort((x, y) => (y.width || 0) - (x.width || 0))[0]?.url ?? null,
      releaseDate: a.release_date ?? "",
      totalTracks: a.total_tracks ?? 0,
      releaseType: a.album_type ?? "album",
    }));
}

export async function getSpotifyReleaseTracks(spotifyId: string): Promise<
  { id: string; name: string; url: string; durationMs: number; trackNumber: number; artists: { id: string; name: string; url: string }[] }[]
> {
  const data = (await spotifyFetch(`/albums/${spotifyId}/tracks`)) as {
    items?: { id: string; name: string; external_urls: { spotify: string }; duration_ms: number; track_number: number; artists: { id: string; name: string; external_urls: { spotify: string } }[] }[];
  } | null;
  return (data?.items ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    url: t.external_urls?.spotify ?? "",
    durationMs: t.duration_ms ?? 0,
    trackNumber: t.track_number ?? 0,
    artists: (t.artists ?? []).map((a) => ({ id: a.id, name: a.name, url: a.external_urls?.spotify ?? "" })),
  }));
}

export async function getSpotifyRelease(spotifyId: string): Promise<{
  id: string;
  name: string;
  url: string;
  image: string | null;
  releaseDate: string;
  totalTracks: number;
  releaseType: string;
  artists: { id: string; name: string; url: string }[];
  tracks: { id: string; name: string; url: string; durationMs: number; trackNumber: number; artists: { id: string; name: string; url: string }[] }[];
} | null> {
  type SpotifyTrackItem = { id: string; name: string; external_urls: { spotify: string }; duration_ms: number; track_number: number; artists: { id: string; name: string; external_urls: { spotify: string } }[] };
  const data = (await spotifyFetch(`/albums/${spotifyId}`)) as {
    id: string; name: string; external_urls: { spotify: string }; images: { url: string; width: number }[];
    release_date: string; total_tracks: number; album_type: string;
    artists: { id: string; name: string; external_urls: { spotify: string } }[];
    tracks: { items: SpotifyTrackItem[]; next: string | null; total: number };
  } | null;
  if (!data) return null;

  // Collect all tracks, paginating if needed (Spotify embeds only first 50)
  let allTrackItems: SpotifyTrackItem[] = data.tracks?.items ?? [];
  let nextUrl = data.tracks?.next;
  while (nextUrl && allTrackItems.length < (data.total_tracks || 200)) {
    const path = nextUrl.replace("https://api.spotify.com/v1", "");
    const page = (await spotifyFetch(path)) as { items?: SpotifyTrackItem[]; next: string | null } | null;
    if (!page?.items?.length) break;
    allTrackItems = allTrackItems.concat(page.items);
    nextUrl = page.next;
  }

  const bestImage = (data.images ?? []).sort((a, b) => (b.width || 0) - (a.width || 0))[0]?.url ?? null;
  return {
    id: data.id,
    name: data.name,
    url: data.external_urls?.spotify ?? "",
    image: bestImage,
    releaseDate: data.release_date ?? "",
    totalTracks: data.total_tracks ?? 0,
    releaseType: data.album_type ?? "album",
    artists: (data.artists ?? []).map((a) => ({ id: a.id, name: a.name, url: a.external_urls?.spotify ?? "" })),
    tracks: allTrackItems.map((t) => ({
      id: t.id,
      name: t.name,
      url: t.external_urls?.spotify ?? "",
      durationMs: t.duration_ms ?? 0,
      trackNumber: t.track_number ?? 0,
      artists: (t.artists ?? []).map((a) => ({ id: a.id, name: a.name, url: a.external_urls?.spotify ?? "" })),
    })),
  };
}

// --- iTunes ---

export async function searchItunes(
  track: string,
  artist: string
): Promise<{
  artworkUrl: string | null;
  snippetUrl: string | null;
  trackViewUrl: string | null;
  collectionId: number | null;
  collectionViewUrl: string | null;
  artistId: number | null;
  artistViewUrl: string | null;
}> {
  try {
    const cleanTrack = track.replace(/\s*\(.*?\)\s*/g, "").trim();
    const query = `${cleanTrack} ${artist}`;
    const params = new URLSearchParams({
      term: query,
      media: "music",
      entity: "song",
      limit: "1",
    });
    const res = await fetch(`https://itunes.apple.com/search?${params}`);
    if (!res.ok) return { artworkUrl: null, snippetUrl: null, trackViewUrl: null, collectionId: null, collectionViewUrl: null, artistId: null, artistViewUrl: null };

    const data = (await res.json()) as {
      results: {
        artworkUrl100?: string;
        previewUrl?: string;
        trackViewUrl?: string;
        collectionId?: number;
        collectionViewUrl?: string;
        artistId?: number;
        artistViewUrl?: string;
      }[];
    };
    const r = data.results?.[0];
    if (!r) return { artworkUrl: null, snippetUrl: null, trackViewUrl: null, collectionId: null, collectionViewUrl: null, artistId: null, artistViewUrl: null };

    return {
      artworkUrl: r.artworkUrl100?.replace("100x100", "600x600") ?? null,
      snippetUrl: r.previewUrl ?? null,
      trackViewUrl: r.trackViewUrl ?? null,
      collectionId: r.collectionId ?? null,
      collectionViewUrl: r.collectionViewUrl ?? null,
      artistId: r.artistId ?? null,
      artistViewUrl: r.artistViewUrl ?? null,
    };
  } catch {
    return { artworkUrl: null, snippetUrl: null, trackViewUrl: null, collectionId: null, collectionViewUrl: null, artistId: null, artistViewUrl: null };
  }
}

export async function searchItunesArtist(
  artistName: string
): Promise<{ id: number | null; url: string | null }> {
  try {
    const params = new URLSearchParams({ term: artistName, media: "music", entity: "musicArtist", limit: "10" });
    const res = await fetch(`https://itunes.apple.com/search?${params}`);
    if (!res.ok) return { id: null, url: null };
    const data = (await res.json()) as { results: { artistId?: number; artistName?: string; artistLinkUrl?: string }[] };
    const exactCase = data.results?.find((r) => r.artistName?.trim() === artistName.trim());
    if (exactCase) return { id: exactCase.artistId ?? null, url: exactCase.artistLinkUrl ?? null };
    const lower = artistName.toLowerCase().trim();
    const caseInsensitive = data.results?.find((r) => r.artistName?.toLowerCase().trim() === lower);
    if (caseInsensitive) return { id: caseInsensitive.artistId ?? null, url: caseInsensitive.artistLinkUrl ?? null };
    return { id: null, url: null };
  } catch {
    return { id: null, url: null };
  }
}

export async function searchItunesRelease(
  releaseName: string,
  artistName: string
): Promise<{
  collectionId: number | null;
  collectionViewUrl: string | null;
  artworkUrl: string | null;
  releaseDate: string | null;
  trackCount: number | null;
  artistId: number | null;
  artistViewUrl: string | null;
  collectionType: string | null;
}> {
  const empty = { collectionId: null, collectionViewUrl: null, artworkUrl: null, releaseDate: null, trackCount: null, artistId: null, artistViewUrl: null, collectionType: null };
  try {
    const query = `${releaseName} ${artistName}`;
    const params = new URLSearchParams({ term: query, media: "music", entity: "album", limit: "5" });
    const res = await fetch(`https://itunes.apple.com/search?${params}`);
    if (!res.ok) return empty;
    const data = (await res.json()) as {
      results: {
        collectionId?: number; collectionViewUrl?: string; artworkUrl100?: string;
        releaseDate?: string; trackCount?: number; artistId?: number;
        artistViewUrl?: string; collectionType?: string; collectionName?: string;
        artistName?: string;
      }[];
    };
    const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const match = data.results?.find((r) => {
      const n = normalize(r.collectionName ?? "");
      const target = normalize(releaseName);
      return n === target || n.includes(target) || target.includes(n);
    }) ?? data.results?.[0];
    if (!match) return empty;
    return {
      collectionId: match.collectionId ?? null,
      collectionViewUrl: match.collectionViewUrl ?? null,
      artworkUrl: match.artworkUrl100?.replace("100x100", "600x600") ?? null,
      releaseDate: match.releaseDate?.slice(0, 10) ?? null,
      trackCount: match.trackCount ?? null,
      artistId: match.artistId ?? null,
      artistViewUrl: match.artistViewUrl ?? null,
      collectionType: match.collectionType ?? null,
    };
  } catch {
    return empty;
  }
}

export async function getItunesReleaseTracks(collectionId: number): Promise<{
  releaseName: string | null;
  releaseArt: string | null;
  releaseDate: string | null;
  tracks: { name: string; trackNumber: number; durationMs: number; snippetUrl: string | null; artistName: string; trackViewUrl: string | null }[];
}> {
  const empty = { releaseName: null, releaseArt: null, releaseDate: null, tracks: [] };
  try {
    const res = await fetch(`https://itunes.apple.com/lookup?id=${collectionId}&entity=song&limit=200`);
    if (!res.ok) return empty;
    const data = (await res.json()) as {
      results: {
        wrapperType: string; collectionName?: string; artworkUrl100?: string; releaseDate?: string;
        trackName?: string; trackNumber?: number; trackTimeMillis?: number;
        previewUrl?: string; artistName?: string; trackViewUrl?: string;
      }[];
    };
    const collection = data.results?.find((r) => r.wrapperType === "collection");
    const songs = data.results?.filter((r) => r.wrapperType === "track") ?? [];
    return {
      releaseName: collection?.collectionName ?? null,
      releaseArt: collection?.artworkUrl100?.replace("100x100", "600x600") ?? null,
      releaseDate: collection?.releaseDate?.slice(0, 10) ?? null,
      tracks: songs.map((s) => ({
        name: s.trackName ?? "",
        trackNumber: s.trackNumber ?? 0,
        durationMs: s.trackTimeMillis ?? 0,
        snippetUrl: s.previewUrl ?? null,
        artistName: s.artistName ?? "",
        trackViewUrl: s.trackViewUrl ?? null,
      })),
    };
  } catch {
    return empty;
  }
}

export async function getItunesArtistReleases(artistId: number): Promise<
  { collectionId: number; name: string; artworkUrl: string | null; releaseDate: string | null; trackCount: number; collectionType: string | null }[]
> {
  try {
    const res = await fetch(`https://itunes.apple.com/lookup?id=${artistId}&entity=album&limit=200`);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results: {
        wrapperType: string; collectionId?: number; collectionName?: string;
        artworkUrl100?: string; releaseDate?: string; trackCount?: number;
        collectionType?: string;
      }[];
    };
    return data.results
      ?.filter((r) => r.wrapperType === "collection" && r.collectionId)
      .map((r) => ({
        collectionId: r.collectionId!,
        name: r.collectionName ?? "",
        artworkUrl: r.artworkUrl100?.replace("100x100", "600x600") ?? null,
        releaseDate: r.releaseDate?.slice(0, 10) ?? null,
        trackCount: r.trackCount ?? 0,
        collectionType: r.collectionType ?? null,
      })) ?? [];
  } catch {
    return [];
  }
}

// --- Deezer (snippets + search) ---

export async function searchDeezer(
  track: string,
  artist: string
): Promise<{
  id: number | null;
  snippetUrl: string | null;
  artistId: number | null;
  releaseId: number | null;
  releaseCover: string | null;
  link: string | null;
  artistLink: string | null;
  releaseLink: string | null;
}> {
  try {
    const query = encodeURIComponent(`${track} ${artist}`);
    const res = await fetch(`https://api.deezer.com/search?q=${query}&limit=1`);
    if (!res.ok)
      return { id: null, snippetUrl: null, artistId: null, releaseId: null, releaseCover: null, link: null, artistLink: null, releaseLink: null };

    const data = (await res.json()) as {
      data?: {
        id: number;
        preview: string;
        link: string;
        artist: { id: number; link: string };
        album: { id: number; cover_medium: string; link?: string };
      }[];
    };
    const r = data.data?.[0];
    if (!r)
      return { id: null, snippetUrl: null, artistId: null, releaseId: null, releaseCover: null, link: null, artistLink: null, releaseLink: null };

    return {
      id: r.id,
      snippetUrl: r.preview || null,
      artistId: r.artist?.id ?? null,
      releaseId: r.album?.id ?? null,
      releaseCover: r.album?.cover_medium ?? null,
      link: r.link ?? null,
      artistLink: r.artist?.link ?? null,
      releaseLink: r.album?.link ?? null,
    };
  } catch {
    return { id: null, snippetUrl: null, artistId: null, releaseId: null, releaseCover: null, link: null, artistLink: null, releaseLink: null };
  }
}

export async function getDeezerArtist(deezerId: number): Promise<{
  name: string;
  image: string | null;
  imageXl: string | null;
  link: string | null;
  nbFan: number;
} | null> {
  try {
    const res = await fetch(`https://api.deezer.com/artist/${deezerId}`);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      name: string;
      picture_medium?: string;
      picture_xl?: string;
      link?: string;
      nb_fan?: number;
    };
    return {
      name: data.name,
      image: data.picture_medium ?? null,
      imageXl: data.picture_xl ?? null,
      link: data.link ?? null,
      nbFan: data.nb_fan ?? 0,
    };
  } catch {
    return null;
  }
}

export async function getDeezerRelease(deezerId: number): Promise<{
  title: string;
  cover: string | null;
  link: string | null;
  releaseDate: string | null;
  nbTracks: number;
  tracks: { id: number; title: string; preview: string; duration: number; artists: { name: string; id: number }[] }[];
} | null> {
  try {
    const res = await fetch(`https://api.deezer.com/album/${deezerId}`);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      title: string;
      cover_medium?: string;
      link?: string;
      release_date?: string;
      nb_tracks?: number;
      artist?: { id: number; name: string };
      tracks?: {
        data: { id: number; title: string; preview: string; duration: number; artist?: { id: number; name: string }; contributors?: { id: number; name: string }[] }[];
      };
    };
    const releaseArtist = data.artist ? { name: data.artist.name, id: data.artist.id } : null;
    return {
      title: data.title,
      cover: data.cover_medium ?? null,
      link: data.link ?? null,
      releaseDate: data.release_date ?? null,
      nbTracks: data.nb_tracks ?? 0,
      tracks:
        data.tracks?.data?.map((t) => {
          const artists = t.contributors && t.contributors.length > 0
            ? t.contributors.map((c) => ({ name: c.name, id: c.id }))
            : t.artist
              ? [{ name: t.artist.name, id: t.artist.id }]
              : releaseArtist
                ? [releaseArtist]
                : [];
          return {
            id: t.id,
            title: t.title,
            preview: t.preview,
            duration: t.duration,
            artists,
          };
        }) ?? [],
    };
  } catch {
    return null;
  }
}

export async function getDeezerArtistTopTracks(deezerId: number): Promise<
  { id: number; title: string; preview: string; duration: number; album: { id: number; title: string; cover: string | null } }[]
> {
  try {
    const res = await fetch(`https://api.deezer.com/artist/${deezerId}/top?limit=20`);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      data?: { id: number; title: string; preview: string; duration: number; album: { id: number; title: string; cover_medium?: string } }[];
    };
    return (data.data ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      preview: t.preview,
      duration: t.duration,
      album: { id: t.album.id, title: t.album.title, cover: t.album.cover_medium ?? null },
    }));
  } catch {
    return [];
  }
}

export async function getDeezerArtistReleases(deezerId: number): Promise<
  { id: number; title: string; cover: string | null; releaseDate: string | null; nbTracks: number; type: string; link: string | null }[]
> {
  try {
    const res = await fetch(`https://api.deezer.com/artist/${deezerId}/albums?limit=50`);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      data?: { id: number; title: string; cover_medium?: string; release_date?: string; nb_tracks?: number; record_type?: string; link?: string }[];
    };
    return (data.data ?? []).map((a) => ({
      id: a.id,
      title: a.title,
      cover: a.cover_medium ?? null,
      releaseDate: a.release_date ?? null,
      nbTracks: a.nb_tracks ?? 0,
      type: a.record_type ?? "album",
      link: a.link ?? null,
    }));
  } catch {
    return [];
  }
}

// --- Genius (lyrics, annotations, credits, song relationships) ---

const GENIUS_TOKEN = process.env.GENIUS_ACCESS_TOKEN;

async function geniusFetch(path: string) {
  if (!GENIUS_TOKEN) return null;
  try {
    const res = await fetch(`https://api.genius.com${path}`, {
      headers: { Authorization: `Bearer ${GENIUS_TOKEN}` },
    });
    if (!res.ok) return null;
    return ((await res.json()) as { response: unknown }).response;
  } catch {
    return null;
  }
}

export async function searchGenius(
  track: string,
  artist: string
): Promise<{ id: number | null; url: string | null; artistId: number | null; artistUrl: string | null }> {
  const empty = { id: null, url: null, artistId: null, artistUrl: null };
  const data = (await geniusFetch(
    `/search?q=${encodeURIComponent(`${track} ${artist}`)}`
  )) as { hits?: { result: { id: number; url: string; title: string; primary_artist: { id: number; url: string; name: string } } }[] } | null;

  const hits = data?.hits;
  if (!hits || hits.length === 0) return empty;

  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const normalTrack = normalize(track);
  const normalArtist = normalize(artist);

  const match = hits.find((h) => {
    const t = normalize(h.result.title);
    const a = normalize(h.result.primary_artist?.name ?? "");
    return (t.includes(normalTrack) || normalTrack.includes(t)) &&
           (a.includes(normalArtist) || normalArtist.includes(a));
  });

  const hit = match?.result ?? null;
  if (!hit) return empty;

  return {
    id: hit.id,
    url: hit.url,
    artistId: hit.primary_artist?.id ?? null,
    artistUrl: hit.primary_artist?.url ?? null,
  };
}

export async function getGeniusSong(songId: number): Promise<{
  title: string;
  url: string;
  writersAndProducers: { writers: string[]; producers: string[] };
  relationships: { type: string; songs: { title: string; artist: string; url: string }[] }[];
  album: { name: string; url: string; image: string | null } | null;
  releaseDate: string | null;
  description: string | null;
} | null> {
  const data = (await geniusFetch(`/songs/${songId}`)) as {
    song?: {
      title: string;
      url: string;
      writer_artists?: { name: string }[];
      producer_artists?: { name: string }[];
      song_relationships?: { relationship_type: string; songs: { title: string; url: string; primary_artist: { name: string } }[] }[];
      album?: { name: string; url: string; cover_art_url?: string };
      release_date_for_display?: string;
      description?: { plain?: string };
    };
  } | null;

  const song = data?.song;
  if (!song) return null;

  return {
    title: song.title,
    url: song.url,
    writersAndProducers: {
      writers: song.writer_artists?.map((w) => w.name) ?? [],
      producers: song.producer_artists?.map((p) => p.name) ?? [],
    },
    relationships: (song.song_relationships ?? [])
      .filter((r) => r.songs.length > 0)
      .map((r) => ({
        type: r.relationship_type,
        songs: r.songs.map((s) => ({
          title: s.title,
          artist: s.primary_artist?.name ?? "",
          url: s.url,
        })),
      })),
    album: song.album
      ? { name: song.album.name, url: song.album.url, image: song.album.cover_art_url ?? null }
      : null,
    releaseDate: song.release_date_for_display ?? null,
    description: song.description?.plain ?? null,
  };
}

export async function getGeniusSongAnnotations(songId: number): Promise<
  { body: string; referentText: string; votes: number }[]
> {
  const data = (await geniusFetch(`/referents?song_id=${songId}&per_page=10&text_format=plain`)) as {
    referents?: {
      fragment: string;
      annotations: { body: { plain: string }; votes_total: number }[];
    }[];
  } | null;

  if (!data?.referents) return [];

  return data.referents
    .filter((r) => r.annotations.length > 0)
    .map((r) => ({
      referentText: r.fragment,
      body: r.annotations[0].body.plain,
      votes: r.annotations[0].votes_total,
    }))
    .sort((a, b) => b.votes - a.votes);
}

export async function getGeniusArtist(artistId: number): Promise<{
  name: string;
  url: string;
  image: string | null;
  description: string | null;
} | null> {
  const data = (await geniusFetch(`/artists/${artistId}`)) as {
    artist?: {
      name: string;
      url: string;
      image_url?: string;
      description?: { plain?: string };
    };
  } | null;

  const a = data?.artist;
  if (!a) return null;

  return {
    name: a.name,
    url: a.url,
    image: a.image_url ?? null,
    description: a.description?.plain ?? null,
  };
}

export async function getGeniusReleaseTracks(releaseId: number): Promise<{
  name: string | null;
  image: string | null;
  releaseDate: string | null;
  tracks: { title: string; artistNames: string; url: string }[];
} | null> {
  const data = (await geniusFetch(`/albums/${releaseId}/tracks?per_page=50`)) as {
    tracks?: { song: { title: string; url: string; primary_artist: { name: string }; featured_artists?: { name: string }[] } }[];
  } | null;
  const releaseData = (await geniusFetch(`/albums/${releaseId}`)) as {
    album?: { name: string; cover_art_url?: string; release_date_for_display?: string };
  } | null;
  if (!data?.tracks) return null;
  return {
    name: releaseData?.album?.name ?? null,
    image: releaseData?.album?.cover_art_url ?? null,
    releaseDate: releaseData?.album?.release_date_for_display ?? null,
    tracks: data.tracks.map((t) => {
      const featured = t.song.featured_artists?.map((a) => a.name) ?? [];
      const artistNames = featured.length > 0
        ? `${t.song.primary_artist.name} feat. ${featured.join(", ")}`
        : t.song.primary_artist.name;
      return { title: t.song.title, artistNames, url: t.song.url };
    }),
  };
}

export async function searchGeniusRelease(
  releaseName: string,
  artistName: string
): Promise<{ id: number | null; url: string | null; image: string | null }> {
  const empty = { id: null, url: null, image: null };
  const data = (await geniusFetch(
    `/search?q=${encodeURIComponent(`${releaseName} ${artistName}`)}`
  )) as { hits?: { result: { id: number; url: string; primary_artist: { name: string }; header_image_url?: string; song_art_image_url?: string } }[] } | null;
  if (!data?.hits?.length) return empty;
  // Search returns songs, not albums — we need to get the album from the song
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const hit of data.hits) {
    const songId = hit.result.id;
    const songData = (await geniusFetch(`/songs/${songId}`)) as {
      song?: { album?: { id: number; url: string; cover_art_url?: string; name: string } };
    } | null;
    const album = songData?.song?.album;
    if (album && normalize(album.name).includes(normalize(releaseName))) {
      return { id: album.id, url: album.url, image: album.cover_art_url ?? null };
    }
  }
  return empty;
}

export async function getGeniusArtistSongs(artistId: number): Promise<
  { title: string; releaseName: string | null; releaseImage: string | null; releaseDate: string | null; url: string }[]
> {
  const data = (await geniusFetch(`/artists/${artistId}/songs?sort=popularity&per_page=50`)) as {
    songs?: { title: string; url: string; release_date_for_display?: string; album?: { name: string; cover_art_url?: string } }[];
  } | null;
  return (data?.songs ?? []).map((s) => ({
    title: s.title,
    releaseName: s.album?.name ?? null,
    releaseImage: s.album?.cover_art_url ?? null,
    releaseDate: s.release_date_for_display ?? null,
    url: s.url,
  }));
}

export async function searchGeniusArtist(
  artistName: string
): Promise<{ id: number | null; url: string | null; image: string | null }> {
  const empty = { id: null, url: null, image: null };
  // Try searching for songs by this artist
  const data = (await geniusFetch(
    `/search?q=${encodeURIComponent(artistName)}`
  )) as { hits?: { result: { primary_artist: { id: number; url: string; name: string; image_url?: string } } }[] } | null;
  if (!data?.hits?.length) return empty;
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const target = normalize(artistName);
  // Exact match first
  for (const hit of data.hits) {
    const a = hit.result.primary_artist;
    if (a && normalize(a.name) === target) {
      return { id: a.id, url: a.url, image: a.image_url ?? null };
    }
  }
  // Close match: target starts with or equals the artist name (avoid "sudan" matching "sudan archives")
  for (const hit of data.hits) {
    const a = hit.result.primary_artist;
    if (!a) continue;
    const n = normalize(a.name);
    if (target.startsWith(n) && n.length >= target.length * 0.7) {
      return { id: a.id, url: a.url, image: a.image_url ?? null };
    }
  }
  return empty;
}

export async function getGeniusArtistReleases(artistId: number): Promise<
  { name: string; image: string | null; releaseDate: string | null }[]
> {
  const allSongs: { album?: { name: string; cover_art_url?: string }; release_date_for_display?: string }[] = [];
  let page = 1;
  while (page <= 3) {
    const data = (await geniusFetch(`/artists/${artistId}/songs?sort=release_date&per_page=50&page=${page}`)) as {
      songs?: { album?: { name: string; cover_art_url?: string }; release_date_for_display?: string }[];
      next_page?: number | null;
    } | null;
    if (!data?.songs?.length) break;
    allSongs.push(...data.songs);
    if (!data.next_page) break;
    page = data.next_page;
  }
  const seen = new Map<string, { name: string; image: string | null; releaseDate: string | null }>();
  for (const s of allSongs) {
    if (!s.album?.name) continue;
    const key = s.album.name.toLowerCase().trim();
    if (!seen.has(key)) {
      seen.set(key, {
        name: s.album.name,
        image: s.album.cover_art_url ?? null,
        releaseDate: s.release_date_for_display ?? null,
      });
    }
  }
  return Array.from(seen.values());
}

// --- Genius lyrics scraping ---

export async function getLrcLibLyrics(track: string, artist: string): Promise<{ plain: string | null; synced: string | null }> {
  try {
    const res = await fetch(
      `https://lrclib.net/api/search?track_name=${encodeURIComponent(track)}&artist_name=${encodeURIComponent(artist)}`,
      { headers: { "User-Agent": "qr8ed/1.0" } }
    );
    if (!res.ok) return { plain: null, synced: null };
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return { plain: null, synced: null };
    // Prefer a result that has synced lyrics
    const withSynced = data.find((d: { syncedLyrics?: string }) => d.syncedLyrics && typeof d.syncedLyrics === "string" && d.syncedLyrics.length > 20);
    const best = withSynced ?? data[0];
    const plain = best.plainLyrics;
    const synced = best.syncedLyrics;
    return {
      plain: plain && typeof plain === "string" && plain.length > 20 ? plain : null,
      synced: synced && typeof synced === "string" && synced.length > 20 ? synced : null,
    };
  } catch {
    return { plain: null, synced: null };
  }
}

export async function getGeniusLyrics(geniusUrl: string): Promise<string | null> {
  try {
    const res = await fetch(geniusUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    if (!res.ok) return null;
    const html = await res.text();

    // Extract lyrics containers — need to handle nested divs properly
    const containers: string[] = [];
    const startRe = /data-lyrics-container="true"[^>]*>/g;
    let startMatch: RegExpExecArray | null;
    while ((startMatch = startRe.exec(html)) !== null) {
      let depth = 1;
      let i = startMatch.index + startMatch[0].length;
      const start = i;
      while (i < html.length && depth > 0) {
        if (html.startsWith("<div", i)) depth++;
        else if (html.startsWith("</div>", i)) {
          depth--;
          if (depth === 0) break;
        }
        i++;
      }
      containers.push(html.slice(start, i));
    }
    if (containers.length > 0) {
      return cleanLyricsHtml(containers.join("\n"));
    }

    // Fallback: try Lyrics__Container class
    const fallbackContainers: string[] = [];
    const classRe = /<div class="Lyrics__Container[^"]*"[^>]*>/g;
    let classMatch: RegExpExecArray | null;
    while ((classMatch = classRe.exec(html)) !== null) {
      let depth = 1;
      let i = classMatch.index + classMatch[0].length;
      const start = i;
      while (i < html.length && depth > 0) {
        if (html.startsWith("<div", i)) depth++;
        else if (html.startsWith("</div>", i)) {
          depth--;
          if (depth === 0) break;
        }
        i++;
      }
      fallbackContainers.push(html.slice(start, i));
    }
    if (fallbackContainers.length > 0) {
      return cleanLyricsHtml(fallbackContainers.join("\n"));
    }

    return null;
  } catch {
    return null;
  }
}

export async function getGoogleLyrics(track: string, artist: string): Promise<string | null> {
  try {
    const query = `${track} ${artist} lyrics`;
    const res = await fetch(
      `https://www.google.com/search?q=${encodeURIComponent(query)}`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        },
      }
    );
    if (!res.ok) return null;
    const html = await res.text();

    // Google shows lyrics in a div with data-lyricid or in spans within lyrics card
    const lyricsMatch = html.match(
      /<div[^>]*data-lyricid[^>]*>([\s\S]*?)<\/div>/
    );
    if (lyricsMatch) {
      return cleanLyricsHtml(lyricsMatch[1]);
    }

    // Google also puts lyrics in jscontroller="MjVLYe" containers
    const jsMatch = html.match(
      /jscontroller="MjVLYe"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/
    );
    if (jsMatch) {
      return cleanLyricsHtml(jsMatch[1]);
    }

    // Try extracting from the lyrics knowledge panel spans
    const spanMatches: string[] = [];
    const spanRe =
      /<span class="[^"]*"[^>]*jsname="[^"]*"[^>]*>([\s\S]*?)<\/span>/g;
    let sm: RegExpExecArray | null;
    while ((sm = spanRe.exec(html)) !== null) {
      const text = sm[1].replace(/<[^>]+>/g, "").trim();
      if (text.length > 0) spanMatches.push(text);
    }
    // Google lyrics sections usually have many spans with individual lines
    if (spanMatches.length > 10) {
      const lyrics = spanMatches.join("\n");
      if (lyrics.length > 100) return lyrics;
    }

    return null;
  } catch {
    return null;
  }
}

function cleanLyricsHtml(html: string): string {
  let text = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!text || text.length < 20) return null as unknown as string;
  return text;
}

// --- Unified enrichment: resolve a track name + artist into full metadata ---
// Search: Spotify | Images: iTunes > Genius | Snippets: Deezer > iTunes > Spotify | Details: Genius

export async function enrichTrack(
  trackName: string,
  artistName: string
): Promise<{
  image: string | null;
  snippetUrl: string | null;
  spotifyId: string | null;
  spotifyUrl: string | null;
  spotifyArtistId: string | null;
  spotifyArtistUrl: string | null;
  spotifyReleaseId: string | null;
  spotifyReleaseUrl: string | null;
  itunesUrl: string | null;
  deezerUrl: string | null;
  deezerIdExt: string | null;
  itunesId: string | null;
  deezerArtistId: string | null;
  deezerReleaseId: string | null;
  itunesArtistId: string | null;
  itunesReleaseId: string | null;
  itunesArtistUrl: string | null;
  itunesReleaseUrl: string | null;
  deezerArtistUrl: string | null;
  deezerReleaseUrl: string | null;
  geniusId: string | null;
  geniusUrl: string | null;
  geniusArtistId: string | null;
  geniusArtistUrl: string | null;
  durationMs: number | null;
}> {
  // 1. Spotify for search/discovery + iTunes & Genius in parallel for images & details
  const [spotify, itunes, genius] = await Promise.all([
    searchSpotifyTrack(trackName, artistName),
    searchItunes(trackName, artistName),
    searchGenius(trackName, artistName),
  ]);

  // 2. Deezer for snippet URLs (Spotify killed previews)
  const deezer = await searchDeezer(trackName, artistName);

  // 3. Genius song details for image fallback
  let geniusImage: string | null = null;
  if (genius.id && !itunes.artworkUrl) {
    const song = await getGeniusSong(genius.id);
    geniusImage = song?.album?.image ?? null;
  }

  // Image priority: iTunes > Genius > Deezer
  const image = itunes.artworkUrl ?? geniusImage ?? deezer.releaseCover ?? null;

  return {
    image,
    snippetUrl: deezer.snippetUrl ?? itunes.snippetUrl ?? spotify.snippetUrl ?? null,
    spotifyId: spotify.id,
    spotifyUrl: spotify.url,
    spotifyArtistId: spotify.artistId,
    spotifyArtistUrl: spotify.artistUrl,
    spotifyReleaseId: spotify.releaseId,
    spotifyReleaseUrl: spotify.releaseUrl,
    itunesUrl: itunes.trackViewUrl,
    deezerUrl: deezer.link,
    deezerIdExt: deezer.id?.toString() ?? null,
    itunesId: itunes.collectionId?.toString() ?? null,
    deezerArtistId: deezer.artistId?.toString() ?? null,
    deezerReleaseId: deezer.releaseId?.toString() ?? null,
    itunesArtistId: itunes.artistId?.toString() ?? null,
    itunesReleaseId: itunes.collectionId?.toString() ?? null,
    itunesArtistUrl: itunes.artistViewUrl,
    itunesReleaseUrl: itunes.collectionViewUrl,
    deezerArtistUrl: deezer.artistLink,
    deezerReleaseUrl: deezer.releaseLink,
    geniusId: genius.id?.toString() ?? null,
    geniusUrl: genius.url,
    geniusArtistId: genius.artistId?.toString() ?? null,
    geniusArtistUrl: genius.artistUrl,
    durationMs: spotify.durationMs,
  };
}

// --- Music content validation ---

const NON_MUSIC_TITLE_PATTERNS = [
  /\bprank\b/i,
  /\bvlog\b/i,
  /\btutorial\b/i,
  /\breview\b/i,
  /\bunboxing\b/i,
  /\breaction\b/i,
  /\bgameplay\b/i,
  /\bwalkthrough\b/i,
  /\blet'?s\s+play\b/i,
  /\bpodcast\b/i,
  /\binterview\b/i,
  /\bnews\b/i,
  /\bcooking\b/i,
  /\brecipe\b/i,
  /\bhow\s+to\b/i,
  /\bdiy\b/i,
  /\basmr\b/i,
  /\bcompilation\b/i,
  /\bfails?\b/i,
  /\bfunny\b/i,
  /\bmeme\b/i,
  /\bchallenge\b/i,
  /\bstorytime\b/i,
  /\bhaul\b/i,
  /\bgrwm\b/i,
  /\bget ready with me\b/i,
  /\bmukbang\b/i,
  /\btimelapse\b/i,
  /\bstream\s*(highlight|clip)/i,
  /\btwitch\b/i,
  /\bfortnite\b/i,
  /\bminecraft\b/i,
  /\broblox\b/i,
  /\bgta\b/i,
  /\bcall\s*of\s*duty\b/i,
  /\bfyp\b/i,
  /\btiktok\b/i,
  /\bshorts?\b/i,
  /\bsubscribe\b/i,
  /\blike\s+and\b/i,
  /\bpart\s+\d+\b.*\b(prank|vlog|challenge|reaction)\b/i,
  /\b#\w*prank\w*\b/i,
  /\b#\w*funny\w*\b/i,
  /\b#\w*viral\w*\b/i,
  /\b#fyp\b/i,
  /\b(ep\.?|episode)\s*\d+\b/i,
  /\bclips?\b.*\bchannel\b/i,
];

const NON_MUSIC_ARTIST_PATTERNS = [
  /\bgaming\b/i,
  /\bclips?\b/i,
  /\bstreamer\b/i,
  /\bhighlights?\b/i,
  /\bcompilations?\b/i,
  /\bfunnytaker\b/i,
  /\breacts?\b/i,
  /\bpranks?\b/i,
];

export function isLikelyNonMusic(track: string, artist: string): boolean {
  if (NON_MUSIC_TITLE_PATTERNS.some((p) => p.test(track))) return true;
  if (NON_MUSIC_ARTIST_PATTERNS.some((p) => p.test(artist))) return true;

  const hashtagCount = (track.match(/#\w+/g) || []).length;
  if (hashtagCount >= 2) return true;

  if (track.length > 120) return true;

  const emojiPattern = /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
  const emojiCount = (track.match(new RegExp(emojiPattern.source, "gu")) || []).length;
  if (emojiCount >= 3) return true;

  return false;
}

export async function validateMusicContent(
  track: string,
  artist: string
): Promise<{ isMusic: boolean; confidence: "high" | "medium" | "low"; reason?: string }> {
  if (isLikelyNonMusic(track, artist)) {
    return { isMusic: false, confidence: "high", reason: "title_pattern_match" };
  }

  const itunes = await searchItunes(track, artist);
  if (itunes.artworkUrl || itunes.trackViewUrl) {
    return { isMusic: true, confidence: "high" };
  }

  const deezer = await searchDeezer(track, artist);
  if (deezer.id) {
    return { isMusic: true, confidence: "high" };
  }

  return { isMusic: false, confidence: "medium", reason: "no_music_service_match" };
}

// --- YouTube Music search (for playback) ---

const YOUTUBE_DATA_API = "https://www.googleapis.com/youtube/v3";

const YOUTUBE_API_KEYS: string[] = [
  process.env.YOUTUBE_API_KEY,
  process.env.YOUTUBE_API_KEY_2,
  process.env.YOUTUBE_API_KEY_3,
  process.env.YOUTUBE_API_KEY_4,
  process.env.YOUTUBE_API_KEY_5,
].filter((k): k is string => !!k);

let ytKeyIndex = 0;
function getNextYouTubeKey(): string | null {
  if (YOUTUBE_API_KEYS.length === 0) return null;
  const key = YOUTUBE_API_KEYS[ytKeyIndex % YOUTUBE_API_KEYS.length];
  ytKeyIndex++;
  return key;
}

export type YouTubeSearchResult = { videoId: string } | { error: "quota_exhausted" } | null;

export async function searchYouTubeVideo(
  trackName: string,
  artistName: string,
  _durationMs?: number | null
): Promise<YouTubeSearchResult> {
  if (YOUTUBE_API_KEYS.length === 0) return { error: "quota_exhausted" };

  const query = `${artistName} ${trackName}`;

  for (let attempt = 0; attempt < YOUTUBE_API_KEYS.length; attempt++) {
    const apiKey = getNextYouTubeKey()!;
    const results = await youtubeSearch(apiKey, query);
    if (results === null) continue;
    if (results.length === 0) return null;

    const LYRICS_CHANNELS = /lyric|letra|camp|karaoke/i;
    const OFFICIAL_CHANNELS = /official|vevo|- topic$/i;
    const LYRICS_TITLES = /\(lyric|lyric\)|lyrics\b|\blyric\b|letra/i;

    const scored = results.map((r) => {
      let score = 0;
      if (OFFICIAL_CHANNELS.test(r.channelTitle)) score += 10;
      if (LYRICS_CHANNELS.test(r.channelTitle)) score -= 5;
      if (LYRICS_TITLES.test(r.title)) score -= 3;
      if (/official\s*(audio|video|music)/i.test(r.title)) score += 5;
      return { ...r, score };
    });
    scored.sort((a, b) => b.score - a.score);

    return { videoId: scored[0].videoId };
  }

  console.error("[YouTube Search] All API keys exhausted");
  return { error: "quota_exhausted" };
}

type YTResult = { videoId: string; title: string; channelTitle: string };

// Returns YTResult[] on success, null on quota/auth error (caller should try next key)
async function youtubeSearch(apiKey: string, query: string): Promise<YTResult[] | null> {
  try {
    const params = new URLSearchParams({
      part: "snippet",
      q: query,
      type: "video",
      videoCategoryId: "10",
      maxResults: "5",
      key: apiKey,
    });
    const res = await fetch(`${YOUTUBE_DATA_API}/search?${params}`);
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error(`[YouTube Search] ${res.status}: ${text.slice(0, 200)}`);
      return null; // signal caller to try next key
    }
    const data = await res.json() as { items?: { id: { videoId: string }; snippet: { title: string; channelTitle: string } }[] };
    return (data.items ?? []).map((item) => ({
      videoId: item.id.videoId,
      title: item.snippet.title,
      channelTitle: item.snippet.channelTitle,
    }));
  } catch {
    return null;
  }
}

async function getYouTubeVideoDuration(apiKey: string, videoId: string): Promise<number | null> {
  try {
    const params = new URLSearchParams({
      part: "contentDetails",
      id: videoId,
      key: apiKey,
    });
    const res = await fetch(`${YOUTUBE_DATA_API}/videos?${params}`);
    if (!res.ok) return null;
    const data = await res.json() as { items?: { contentDetails: { duration: string } }[] };
    const iso = data.items?.[0]?.contentDetails?.duration;
    if (!iso) return null;
    const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!match) return null;
    return ((parseInt(match[1] ?? "0") * 3600) + (parseInt(match[2] ?? "0") * 60) + (parseInt(match[3] ?? "0"))) * 1000;
  } catch {
    return null;
  }
}
