"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/app-shell";

type SavedPlaylist = { id: string; spotifyId?: string; source?: string; name: string; image?: string; tracks: number; owner: string };

function extractPlaylistId(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/open\.spotify\.com\/playlist\/([a-zA-Z0-9]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9]{22}$/.test(trimmed)) return trimmed;
  return null;
}

type ModalMode = null | "choose" | "import" | "create";

export default function LibraryPage() {
  const [playlists, setPlaylists] = useState<SavedPlaylist[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<ModalMode>(null);

  // Import state
  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Create state
  const [createName, setCreateName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/library")
      .then((r) => r.json())
      .then((d) => setPlaylists(d.playlists ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const closeModal = () => {
    setModal(null);
    setImportUrl("");
    setImportError(null);
    setCreateName("");
    setCreateError(null);
  };

  const handleImport = async () => {
    setImportError(null);
    const id = extractPlaylistId(importUrl);
    if (!id) {
      setImportError("Paste a valid Spotify playlist URL or ID");
      return;
    }
    if (playlists.some((p) => p.id === id)) {
      setImportError("Already in your library");
      return;
    }
    setImporting(true);
    try {
      const res = await fetch(`/api/spotify/playlists/${id}`);
      if (!res.ok) {
        setImportError("Could not find that playlist. Make sure it's public.");
        return;
      }
      const data = await res.json();
      const pl = data.playlist;
      if (!pl) {
        setImportError("Could not find that playlist.");
        return;
      }
      await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playlists: [{ spotifyId: pl.id, name: pl.name, image: pl.image, tracks: data.total ?? 0, owner: pl.owner }] }),
      });
      setPlaylists([{ id: pl.id, name: pl.name, image: pl.image, tracks: data.total ?? 0, owner: pl.owner }, ...playlists]);
      closeModal();
    } catch {
      setImportError("Something went wrong. Try again.");
    } finally {
      setImporting(false);
    }
  };

  const handleCreate = async () => {
    setCreateError(null);
    const name = createName.trim();
    if (!name) {
      setCreateError("Give your playlist a name");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playlists: [{ name, tracks: 0, owner: "you" }] }),
      });
      const data = await res.json();
      const created = data.playlists?.[0];
      if (created) {
        setPlaylists([{ id: created.id ?? created.spotifyId ?? crypto.randomUUID(), name, tracks: 0, owner: "you" }, ...playlists]);
      }
      closeModal();
    } catch {
      setCreateError("Something went wrong. Try again.");
    } finally {
      setCreating(false);
    }
  };

  const handleRemove = async (id: string) => {
    setPlaylists(playlists.filter((p) => p.id !== id));
    await fetch("/api/library", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
  };

  return (
    <AppShell>
      <div className="p-4 sm:p-6">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Library</h2>
          <button
            onClick={() => setModal("choose")}
            className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Add Playlist
          </button>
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
            <p className="text-xs mt-1">Hit &quot;Add Playlist&quot; to get started</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {playlists.map((p) => (
              <div key={p.id} className="group relative">
                <Link href={p.spotifyId && !p.spotifyId.startsWith("local_") ? `/playlist/${p.spotifyId}` : `/playlist/${p.id}?source=${p.source || "custom"}`}>
                  <div className="relative aspect-square overflow-hidden rounded-lg bg-surface">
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
                    {p.source === "spotify" && (
                      <div className="absolute bottom-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1DB954] shadow-md">
                        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="white">
                          <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
                        </svg>
                      </div>
                    )}
                  </div>
                  <p className="mt-2 truncate text-sm font-medium group-hover:text-accent">{p.name}</p>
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

      {/* Modal overlay */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={closeModal}>
          <div className="w-full max-w-sm mx-4 rounded-xl border border-border bg-background p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>

            {/* Choose mode */}
            {modal === "choose" && (
              <>
                <h3 className="text-base font-semibold mb-4">Add Playlist</h3>
                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => setModal("create")}
                    className="flex items-center gap-3 rounded-lg border border-border p-4 text-left transition-colors hover:bg-surface-hover"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Create playlist</p>
                      <p className="text-xs text-muted">Start a new empty playlist</p>
                    </div>
                  </button>
                  <button
                    onClick={() => setModal("import")}
                    className="flex items-center gap-3 rounded-lg border border-border p-4 text-left transition-colors hover:bg-surface-hover"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-green-500/10 text-green-400">
                      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Import from Spotify</p>
                      <p className="text-xs text-muted">Add a playlist by link</p>
                    </div>
                  </button>
                </div>
                <button onClick={closeModal} className="mt-4 w-full rounded-lg border border-border py-2 text-sm text-muted transition-colors hover:bg-surface-hover">
                  Cancel
                </button>
              </>
            )}

            {/* Import from Spotify */}
            {modal === "import" && (
              <>
                <div className="flex items-center gap-2 mb-4">
                  <button onClick={() => setModal("choose")} className="text-muted hover:text-foreground transition-colors">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                    </svg>
                  </button>
                  <h3 className="text-base font-semibold">Import from Spotify</h3>
                </div>
                <input
                  type="text"
                  placeholder="https://open.spotify.com/playlist/..."
                  value={importUrl}
                  onChange={(e) => { setImportUrl(e.target.value); setImportError(null); }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleImport(); }}
                  autoFocus
                  className="w-full rounded-lg border border-border bg-surface py-2 px-3 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-accent"
                />
                {importError && <p className="mt-2 text-xs text-red-400">{importError}</p>}
                <div className="mt-4 flex gap-2">
                  <button onClick={closeModal} className="flex-1 rounded-lg border border-border py-2 text-sm text-muted transition-colors hover:bg-surface-hover">
                    Cancel
                  </button>
                  <button
                    onClick={handleImport}
                    disabled={importing || !importUrl.trim()}
                    className="flex-1 rounded-lg bg-accent py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {importing ? "Importing..." : "Import"}
                  </button>
                </div>
              </>
            )}

            {/* Create playlist */}
            {modal === "create" && (
              <>
                <div className="flex items-center gap-2 mb-4">
                  <button onClick={() => setModal("choose")} className="text-muted hover:text-foreground transition-colors">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                    </svg>
                  </button>
                  <h3 className="text-base font-semibold">Create playlist</h3>
                </div>
                <input
                  type="text"
                  placeholder="Playlist name"
                  value={createName}
                  onChange={(e) => { setCreateName(e.target.value); setCreateError(null); }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); }}
                  autoFocus
                  className="w-full rounded-lg border border-border bg-surface py-2 px-3 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-accent"
                />
                {createError && <p className="mt-2 text-xs text-red-400">{createError}</p>}
                <div className="mt-4 flex gap-2">
                  <button onClick={closeModal} className="flex-1 rounded-lg border border-border py-2 text-sm text-muted transition-colors hover:bg-surface-hover">
                    Cancel
                  </button>
                  <button
                    onClick={handleCreate}
                    disabled={creating || !createName.trim()}
                    className="flex-1 rounded-lg bg-accent py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {creating ? "Creating..." : "Create"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
