"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/app-shell";

type SavedPlaylist = { id: string; name: string; image?: string; tracks: number; owner: string };

function extractPlaylistId(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/open\.spotify\.com\/playlist\/([a-zA-Z0-9]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9]{22}$/.test(trimmed)) return trimmed;
  return null;
}

const STORAGE_KEY = "qr8ed_library";

export default function LibraryPage() {
  const [playlists, setPlaylists] = useState<SavedPlaylist[]>([]);
  const [input, setInput] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [linkedUsername, setLinkedUsername] = useState<string | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setPlaylists(JSON.parse(stored));
    } catch {}

    fetch("/api/spotify/username")
      .then((r) => r.json())
      .then((d) => {
        if (d.spotifyUsername) setLinkedUsername(d.spotifyUsername);
      })
      .catch(() => {});
  }, []);

  const save = (list: SavedPlaylist[]) => {
    setPlaylists(list);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  };

  const handleAdd = async () => {
    setError(null);
    const playlistId = extractPlaylistId(input);
    if (!playlistId) {
      setError("Paste a Spotify playlist URL or ID");
      return;
    }
    if (playlists.some((p) => p.id === playlistId)) {
      setError("Already in your library");
      return;
    }
    setAdding(true);
    try {
      const res = await fetch(`/api/spotify/playlists/${playlistId}`);
      if (!res.ok) {
        setError("Could not find that playlist. Make sure it's public.");
        return;
      }
      const data = await res.json();
      const pl = data.playlist;
      if (!pl) {
        setError("Could not find that playlist.");
        return;
      }
      save([{ id: pl.id, name: pl.name, image: pl.image, tracks: data.total ?? 0, owner: pl.owner }, ...playlists]);
      setInput("");
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = (id: string) => {
    save(playlists.filter((p) => p.id !== id));
  };

  const handleSync = async () => {
    if (!linkedUsername) return;
    setSyncing(true);
    try {
      const res = await fetch(`/api/spotify/users/${encodeURIComponent(linkedUsername)}/playlists`);
      if (!res.ok) return;
      const data = await res.json();
      const fetched: SavedPlaylist[] = data.playlists ?? [];
      const existingIds = new Set(playlists.map((p) => p.id));
      const newOnes = fetched.filter((p) => !existingIds.has(p.id));
      if (newOnes.length > 0) {
        save([...newOnes, ...playlists]);
      }
    } catch {}
    finally {
      setSyncing(false);
    }
  };

  return (
    <AppShell>
      <div className="p-4 sm:p-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold">Library</h2>
          {linkedUsername && (
            <button
              onClick={handleSync}
              disabled={syncing}
              className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground disabled:opacity-50"
            >
              <svg className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182M2.985 19.644l3.181-3.183" />
              </svg>
              {syncing ? "Syncing..." : "Sync from Spotify"}
            </button>
          )}
        </div>

        {/* Add individual playlist */}
        <div className="mb-6 max-w-lg">
          <p className="text-sm text-muted mb-3">
            {linkedUsername
              ? "Add a playlist by link, or sync your public playlists above"
              : <>Add a playlist by link, or <Link href="/connections" className="text-accent hover:underline">link your Spotify</Link> to import all your playlists</>
            }
          </p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="https://open.spotify.com/playlist/... or playlist ID"
              value={input}
              onChange={(e) => { setInput(e.target.value); setError(null); }}
              onKeyDown={(e) => { if (e.key === "Enter") handleAdd(); }}
              className="flex-1 rounded-lg border border-border bg-surface py-2 px-3 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-accent"
            />
            <button
              onClick={handleAdd}
              disabled={adding || !input.trim()}
              className="shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {adding ? "Adding..." : "Add"}
            </button>
          </div>
          {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
        </div>

        {playlists.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted">
            <svg className="h-12 w-12 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
            </svg>
            <p className="text-sm">No playlists yet</p>
            <p className="text-xs mt-1">
              {linkedUsername
                ? "Hit \"Sync from Spotify\" to import your playlists"
                : <>Paste a link above or <Link href="/connections" className="text-accent hover:underline">link your Spotify</Link></>
              }
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {playlists.map((p) => (
              <div key={p.id} className="group relative">
                <Link href={`/playlist/${p.id}`}>
                  <div className="aspect-square overflow-hidden rounded-lg bg-surface">
                    {p.image ? (
                      <img
                        src={p.image}
                        alt=""
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-surface text-muted">
                        <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
                        </svg>
                      </div>
                    )}
                  </div>
                  <p className="mt-2 truncate text-sm font-medium group-hover:text-accent">{p.name}</p>
                  <p className="truncate text-xs text-muted">
                    {p.tracks} track{p.tracks !== 1 && "s"}
                  </p>
                </Link>
                <button
                  onClick={() => handleRemove(p.id)}
                  className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100 hover:bg-red-500"
                  title="Remove from library"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
