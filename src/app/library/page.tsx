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

function extractUserId(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/open\.spotify\.com\/user\/([a-zA-Z0-9._-]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9._-]{1,60}$/.test(trimmed)) return trimmed;
  return null;
}

const STORAGE_KEY = "qr8ed_library";

export default function LibraryPage() {
  const [playlists, setPlaylists] = useState<SavedPlaylist[]>([]);
  const [input, setInput] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [usernameInput, setUsernameInput] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResults, setImportResults] = useState<SavedPlaylist[] | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [savedUsername, setSavedUsername] = useState<string | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setPlaylists(JSON.parse(stored));
    } catch {}
    fetch("/api/spotify/username")
      .then((r) => r.json())
      .then((d) => {
        if (d.spotifyUsername) {
          setSavedUsername(d.spotifyUsername);
          setUsernameInput(d.spotifyUsername);
        }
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

  const handleImport = async () => {
    setImportError(null);
    setImportResults(null);
    const userId = extractUserId(usernameInput);
    if (!userId) {
      setImportError("Enter a Spotify username or profile URL");
      return;
    }
    setImporting(true);
    try {
      const res = await fetch(`/api/spotify/users/${encodeURIComponent(userId)}/playlists`);
      if (!res.ok) {
        setImportError("Could not find that user. Check the username.");
        return;
      }
      const data = await res.json();
      const fetched: SavedPlaylist[] = data.playlists ?? [];
      if (fetched.length === 0) {
        setImportError("No public playlists found for this user.");
        return;
      }
      fetch("/api/spotify/username", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spotifyUsername: userId }),
      }).catch(() => {});
      setSavedUsername(userId);
      const existingIds = new Set(playlists.map((p) => p.id));
      const newOnes = fetched.filter((p) => !existingIds.has(p.id));
      if (newOnes.length === 0) {
        setImportError("All playlists already in your library.");
        return;
      }
      setImportResults(newOnes);
      setSelectedIds(new Set(newOnes.map((p) => p.id)));
    } catch {
      setImportError("Something went wrong. Try again.");
    } finally {
      setImporting(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const confirmImport = () => {
    if (!importResults) return;
    const toAdd = importResults.filter((p) => selectedIds.has(p.id));
    save([...toAdd, ...playlists]);
    setImportResults(null);
    setSelectedIds(new Set());
  };

  return (
    <AppShell>
      <div className="p-4 sm:p-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold">Library</h2>
        </div>

        {/* Import from Spotify username */}
        <div className="mb-6 max-w-lg rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1DB954]/10">
              <svg className="h-4 w-4 text-[#1DB954]" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium">Import from Spotify</p>
              <p className="text-xs text-muted">Fetch all your public playlists by username</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Spotify username or profile URL"
              value={usernameInput}
              onChange={(e) => { setUsernameInput(e.target.value); setImportError(null); }}
              onKeyDown={(e) => { if (e.key === "Enter") handleImport(); }}
              className="flex-1 rounded-lg border border-border bg-background py-2 px-3 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-accent"
            />
            <button
              onClick={handleImport}
              disabled={importing || !usernameInput.trim()}
              className="shrink-0 rounded-lg bg-[#1DB954] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {importing ? "Fetching..." : "Import"}
            </button>
          </div>
          {savedUsername && !importResults && (
            <p className="mt-2 text-xs text-muted">Saved username: <span className="font-mono text-foreground">{savedUsername}</span></p>
          )}
          {importError && <p className="mt-2 text-xs text-red-400">{importError}</p>}

          {importResults && (
            <div className="mt-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-muted">
                  {selectedIds.size} of {importResults.length} new playlist{importResults.length !== 1 && "s"} selected
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setSelectedIds(selectedIds.size === importResults.length ? new Set() : new Set(importResults.map((p) => p.id)))}
                    className="text-xs text-accent hover:underline"
                  >
                    {selectedIds.size === importResults.length ? "Deselect all" : "Select all"}
                  </button>
                </div>
              </div>
              <div className="max-h-60 overflow-y-auto rounded-lg border border-border bg-background">
                {importResults.map((p) => (
                  <label
                    key={p.id}
                    className="flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors hover:bg-surface-hover"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.has(p.id)}
                      onChange={() => toggleSelect(p.id)}
                      className="rounded accent-accent"
                    />
                    {p.image ? (
                      <img src={p.image} alt="" className="h-8 w-8 rounded shrink-0" />
                    ) : (
                      <div className="h-8 w-8 rounded bg-surface flex items-center justify-center shrink-0">
                        <svg className="h-4 w-4 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" /></svg>
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{p.name}</p>
                      <p className="text-xs text-muted">{p.tracks} track{p.tracks !== 1 && "s"}</p>
                    </div>
                  </label>
                ))}
              </div>
              <div className="mt-3 flex gap-2 justify-end">
                <button
                  onClick={() => { setImportResults(null); setSelectedIds(new Set()); }}
                  className="rounded-lg px-4 py-2 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmImport}
                  disabled={selectedIds.size === 0}
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  Add {selectedIds.size} playlist{selectedIds.size !== 1 && "s"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Add individual playlist */}
        <div className="mb-6 max-w-lg">
          <p className="text-sm text-muted mb-3">Or add a single playlist by link</p>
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
            <p className="text-xs mt-1">Import your Spotify playlists above or paste a link</p>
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
