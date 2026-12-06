"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/app-shell";

type Playlist = { id: string; name: string; image?: string; tracks: number; owner: string; url?: string };
type RecentContext = { type: string; id?: string; url?: string };
type RecentTrack = { played_at: string; context?: RecentContext };

export default function Home() {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [playlistTotal, setPlaylistTotal] = useState(0);
  const [playlistsLoading, setPlaylistsLoading] = useState(false);
  const playlistOffset = useRef(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [newPlaylistDesc, setNewPlaylistDesc] = useState("");
  const [newPlaylistPublic, setNewPlaylistPublic] = useState(false);
  const [creating, setCreating] = useState(false);
  const [playlistLastPlayed, setPlaylistLastPlayed] = useState<Map<string, string>>(new Map());
  const [sortBy, setSortBy] = useState<"default" | "recent">("recent");
  const playlistSentinel = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const initialLoaded = useRef(false);

  const loadMore = useRef<() => void>(() => {});
  loadMore.current = () => {
    if (loadingRef.current) return;
    if (playlistTotal > 0 && playlistOffset.current >= playlistTotal) return;
    loadingRef.current = true;
    setPlaylistsLoading(true);
    const off = playlistOffset.current;
    fetch(`/api/spotify/playlists?offset=${off}&limit=50`)
      .then((r) => r.json())
      .then((d) => {
        const incoming = d.playlists as Playlist[];
        playlistOffset.current = off + incoming.length;
        setPlaylists((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          const fresh = incoming.filter((p) => !seen.has(p.id));
          return [...prev, ...fresh];
        });
        setPlaylistTotal(d.total);
      })
      .catch(() => {})
      .finally(() => {
        loadingRef.current = false;
        setPlaylistsLoading(false);
      });
  };

  useEffect(() => {
    if (initialLoaded.current) return;
    initialLoaded.current = true;
    loadMore.current();
    fetch("/api/spotify/recently-played")
      .then((r) => r.json())
      .then((d) => {
        const map = new Map<string, string>();
        for (const t of (d.tracks ?? []) as RecentTrack[]) {
          if (t.context?.type === "playlist" && t.context.id && !map.has(t.context.id)) {
            map.set(t.context.id, t.played_at);
          }
        }
        setPlaylistLastPlayed(map);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const sentinel = playlistSentinel.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore.current();
      },
      { rootMargin: "400px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [playlists.length, playlistTotal]);

  const filteredPlaylists = (() => {
    let list = searchQuery.trim()
      ? playlists.filter((p) =>
          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.owner.toLowerCase().includes(searchQuery.toLowerCase())
        )
      : playlists;
    if (sortBy === "recent" && playlistLastPlayed.size > 0) {
      list = [...list].sort((a, b) => {
        const aTime = playlistLastPlayed.get(a.id);
        const bTime = playlistLastPlayed.get(b.id);
        if (aTime && bTime) return new Date(bTime).getTime() - new Date(aTime).getTime();
        if (aTime) return -1;
        if (bTime) return 1;
        return 0;
      });
    }
    return list;
  })();

  const handleCreatePlaylist = async () => {
    if (!newPlaylistName.trim() || creating) return;
    setCreating(true);
    try {
      const res = await fetch("/api/spotify/playlists/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newPlaylistName.trim(),
          description: newPlaylistDesc.trim(),
          public: newPlaylistPublic,
        }),
      });
      if (res.ok) {
        const created = await res.json() as Playlist;
        setPlaylists((prev) => [created, ...prev]);
        setPlaylistTotal((prev) => prev + 1);
        setShowCreateModal(false);
        setNewPlaylistName("");
        setNewPlaylistDesc("");
        setNewPlaylistPublic(false);
      }
    } catch {}
    setCreating(false);
  };

  return (
    <AppShell>
      {() => (
        <>
          <div className="p-4 sm:p-6">
            {/* Playlists header with search and create */}
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-baseline gap-2">
                <h2 className="text-lg font-semibold">Playlists</h2>
                {playlistTotal > 0 && (
                  <span className="text-xs text-muted">{playlistTotal} total</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "default" | "recent")}
                  className="rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-foreground outline-none transition-colors focus:border-accent"
                >
                  <option value="recent">Recently played</option>
                  <option value="default">Default</option>
                </select>
                <div className="relative flex-1 sm:flex-initial">
                  <svg
                    className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted pointer-events-none"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                  </svg>
                  <input
                    type="text"
                    placeholder="Search playlists..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full rounded-lg border border-border bg-surface py-1.5 pl-8 pr-3 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-accent sm:w-56"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                  </svg>
                  New
                </button>
              </div>
            </div>

            {/* Playlists grid */}
            {filteredPlaylists.length === 0 && searchQuery.trim() && !playlistsLoading && (
              <div className="flex flex-col items-center justify-center py-12 text-muted">
                <svg className="h-10 w-10 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                </svg>
                <p className="text-sm">No playlists matching &ldquo;{searchQuery}&rdquo;</p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {filteredPlaylists.map((p) => (
                <Link
                  key={p.id}
                  href={`/playlist/${p.id}`}
                  className="group"
                >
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
              ))}
            </div>

            {playlistsLoading && (
              <div className="flex justify-center py-8">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
              </div>
            )}

            {!playlistsLoading && playlists.length > 0 && playlists.length < playlistTotal && (
              <div className="flex justify-center py-6">
                <button
                  onClick={() => loadMore.current()}
                  className="rounded-lg border border-border px-5 py-2 text-sm font-medium text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
                >
                  Load more ({playlists.length} of {playlistTotal})
                </button>
              </div>
            )}
            <div ref={playlistSentinel} />
          </div>

          {/* Create playlist modal */}
          {showCreateModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setShowCreateModal(false)}>
              <div
                className="mx-4 w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-xl"
                onClick={(e) => e.stopPropagation()}
              >
                <h3 className="text-lg font-semibold mb-4">New Playlist</h3>
                <div className="flex flex-col gap-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">Name</label>
                    <input
                      type="text"
                      value={newPlaylistName}
                      onChange={(e) => setNewPlaylistName(e.target.value)}
                      placeholder="My playlist"
                      autoFocus
                      className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-accent"
                      onKeyDown={(e) => { if (e.key === "Enter") handleCreatePlaylist(); }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">Description <span className="text-muted">(optional)</span></label>
                    <textarea
                      value={newPlaylistDesc}
                      onChange={(e) => setNewPlaylistDesc(e.target.value)}
                      placeholder="Add a description..."
                      rows={2}
                      className="w-full resize-none rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-accent"
                    />
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newPlaylistPublic}
                      onChange={(e) => setNewPlaylistPublic(e.target.checked)}
                      className="h-4 w-4 rounded border-border accent-accent"
                    />
                    <span className="text-sm text-muted">Make public</span>
                  </label>
                </div>
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    onClick={() => setShowCreateModal(false)}
                    className="rounded-lg px-4 py-2 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleCreatePlaylist}
                    disabled={!newPlaylistName.trim() || creating}
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {creating ? "Creating..." : "Create"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
