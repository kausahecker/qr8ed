"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/app-shell";

type SavedPlaylist = { id: string; name: string; image?: string; tracks: number; owner: string };

function extractPlaylistIds(input: string): string[] {
  const ids = new Set<string>();
  const regex = /open\.spotify\.com\/playlist\/([a-zA-Z0-9]+)/g;
  let match;
  while ((match = regex.exec(input)) !== null) {
    ids.add(match[1]);
  }
  for (const part of input.split(/[\s,]+/)) {
    const trimmed = part.trim();
    if (/^[a-zA-Z0-9]{22}$/.test(trimmed)) ids.add(trimmed);
  }
  return [...ids];
}

export default function LibraryPage() {
  const [playlists, setPlaylists] = useState<SavedPlaylist[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [adding, setAdding] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/library")
      .then((r) => r.json())
      .then((d) => setPlaylists(d.playlists ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleAdd = async () => {
    setError(null);
    setProgress(null);
    const ids = extractPlaylistIds(input);
    if (ids.length === 0) {
      setError("Paste one or more Spotify playlist links");
      return;
    }
    const existingIds = new Set(playlists.map((p) => p.id));
    const newIds = ids.filter((id) => !existingIds.has(id));
    if (newIds.length === 0) {
      setError(ids.length === 1 ? "Already in your library" : "All playlists already in your library");
      return;
    }
    setAdding(true);
    const toSave: { spotifyId: string; name: string; image?: string; tracks: number; owner: string }[] = [];
    const added: SavedPlaylist[] = [];
    let failed = 0;

    for (let i = 0; i < newIds.length; i++) {
      setProgress(`Fetching ${i + 1} of ${newIds.length}...`);
      try {
        const res = await fetch(`/api/spotify/playlists/${newIds[i]}`);
        if (!res.ok) { failed++; continue; }
        const data = await res.json();
        const pl = data.playlist;
        if (!pl) { failed++; continue; }
        const entry = { spotifyId: pl.id, name: pl.name, image: pl.image, tracks: data.total ?? 0, owner: pl.owner };
        toSave.push(entry);
        added.push({ id: pl.id, name: pl.name, image: pl.image, tracks: data.total ?? 0, owner: pl.owner });
      } catch { failed++; }
    }

    if (toSave.length > 0) {
      setProgress("Saving...");
      await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playlists: toSave }),
      });
      setPlaylists([...added, ...playlists]);
    }

    setInput("");
    setProgress(null);
    if (failed > 0 && added.length > 0) {
      setError(`Added ${added.length}, ${failed} failed (not public or not found)`);
    } else if (failed > 0 && added.length === 0) {
      setError("Could not find those playlists. Make sure they're public.");
    }
    setAdding(false);
  };

  const handleRemove = async (spotifyId: string) => {
    setPlaylists(playlists.filter((p) => p.id !== spotifyId));
    await fetch("/api/library", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spotifyId }),
    });
  };

  return (
    <AppShell>
      <div className="p-4 sm:p-6">
        <h2 className="text-lg font-semibold mb-6">Library</h2>

        <div className="mb-6 max-w-lg">
          <p className="text-sm text-muted mb-3">
            Paste Spotify playlist links to add them — you can paste multiple at once
          </p>
          <textarea
            placeholder={"https://open.spotify.com/playlist/...\nPaste multiple links, one per line"}
            value={input}
            onChange={(e) => { setInput(e.target.value); setError(null); }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !input.includes("\n")) { e.preventDefault(); handleAdd(); } }}
            rows={3}
            className="w-full rounded-lg border border-border bg-surface py-2 px-3 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-accent resize-none"
          />
          <div className="mt-2 flex items-center gap-3">
            <button
              onClick={handleAdd}
              disabled={adding || !input.trim()}
              className="shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {adding ? "Adding..." : "Add"}
            </button>
            {progress && <span className="text-xs text-muted">{progress}</span>}
            {error && <p className="text-xs text-red-400">{error}</p>}
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted border-t-accent" />
          </div>
        ) : playlists.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted">
            <svg className="h-12 w-12 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
            </svg>
            <p className="text-sm">No playlists yet</p>
            <p className="text-xs mt-1">Paste playlist links above to get started</p>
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
