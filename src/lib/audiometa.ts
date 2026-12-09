const BASE = "https://api.audiometa.io/v1";
const API_KEY = process.env.AUDIOMETA_API_KEY;

async function amFetch<T>(path: string): Promise<T | null> {
  if (!API_KEY) return null;
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${API_KEY}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return res.json();
}

export type AudioMetaArtist = {
  id: string;
  name: string;
  genres: string[];
  bio?: string;
  country_code?: string;
  followers?: { total: number };
  stats?: {
    spotify?: { monthly_listeners?: number; followers?: number };
    youtube?: { followers?: number };
    instagram?: { followers?: number };
    tiktok?: { followers?: number };
    soundcloud?: { followers?: number };
  };
  external_ids?: Record<string, string>;
};

export type AudioMetaTrack = {
  id: string;
  name: string;
  duration_ms: number;
  explicit: boolean;
  popularity: number;
  external_ids?: { isrc?: string; [k: string]: string | undefined };
  audio_features?: {
    tempo?: number;
    key?: number;
    mode?: number;
    energy?: number;
    danceability?: number;
    valence?: number;
    loudness?: number;
    time_signature?: number;
  } | null;
  playcounts?: {
    spotify?: number;
    youtube?: number;
    soundcloud?: number;
  };
};

type SearchResult<T> = {
  items: T[];
  total: number;
  limit: number;
  offset: number;
};

export async function searchArtist(name: string): Promise<AudioMetaArtist | null> {
  const data = await amFetch<{ artists: SearchResult<AudioMetaArtist> }>(
    `/search?q=${encodeURIComponent(name)}&type=artist&limit=5`
  );
  if (!data?.artists?.items?.length) return null;
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const target = normalize(name);
  return data.artists.items.find((a) => normalize(a.name) === target) ?? data.artists.items[0];
}

export async function getArtist(audioMetaId: string): Promise<AudioMetaArtist | null> {
  return amFetch<AudioMetaArtist>(`/artists/${audioMetaId}`);
}

export async function searchTrack(name: string, artist: string): Promise<AudioMetaTrack | null> {
  const data = await amFetch<{ tracks: SearchResult<AudioMetaTrack> }>(
    `/search?q=${encodeURIComponent(`${artist} ${name}`)}&type=track&limit=10`
  );
  if (!data?.tracks?.items?.length) return null;
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const targetTrack = normalize(name);
  const targetArtist = normalize(artist);
  return (
    data.tracks.items.find(
      (t) => normalize(t.name) === targetTrack
    ) ??
    data.tracks.items.find(
      (t) => normalize(t.name).includes(targetTrack) || targetTrack.includes(normalize(t.name))
    ) ??
    data.tracks.items[0]
  );
}

export async function getTrack(audioMetaId: string): Promise<AudioMetaTrack | null> {
  return amFetch<AudioMetaTrack>(`/tracks/${audioMetaId}`);
}

const KEY_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"] as const;
const CAMELOT: Record<string, string> = {
  "C-major": "8B", "C-minor": "5A",
  "C♯-major": "3B", "C♯-minor": "12A",
  "D-major": "10B", "D-minor": "7A",
  "D♯-major": "5B", "D♯-minor": "2A",
  "E-major": "12B", "E-minor": "9A",
  "F-major": "7B", "F-minor": "4A",
  "F♯-major": "2B", "F♯-minor": "11A",
  "G-major": "9B", "G-minor": "6A",
  "G♯-major": "4B", "G♯-minor": "1A",
  "A-major": "11B", "A-minor": "8A",
  "A♯-major": "6B", "A♯-minor": "3A",
  "B-major": "1B", "B-minor": "10A",
};

export function formatKey(key: number | null | undefined, mode: number | null | undefined): string | null {
  if (key == null || key < 0 || key > 11) return null;
  const name = KEY_NAMES[key];
  const modeName = mode === 1 ? "major" : "minor";
  return `${name} ${modeName}`;
}

export function getCamelotCode(key: number | null | undefined, mode: number | null | undefined): string | null {
  if (key == null || key < 0 || key > 11) return null;
  const name = KEY_NAMES[key];
  const modeName = mode === 1 ? "major" : "minor";
  return CAMELOT[`${name}-${modeName}`] ?? null;
}

export function formatFollowers(n: number | null | undefined): string {
  if (n == null) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}
