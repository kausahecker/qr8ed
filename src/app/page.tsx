"use client";

import { useSession, signOut } from "next-auth/react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Sidebar from "@/components/sidebar";

type SpotifyStatus = { linked: false } | { linked: true; display_name: string; image?: string };
type NowPlaying =
  | { playing: false }
  | { playing: true; name: string; artist: string; album: string; image?: string; progress_ms: number; duration_ms: number; url?: string; context?: { type: string; name?: string; id?: string; url?: string } };
type Playlist = { id: string; name: string; image?: string; tracks: number; owner: string; url?: string };

type Track = {
  id: string; name: string; artist: string; album: string;
  image?: string; duration_ms: number; url?: string;
};

type Artist = {
  id: string; name: string; image?: string;
  genres: string[]; followers: number; url?: string;
};

type Album = {
  id: string; name: string; image?: string; artist: string;
  releaseDate: string; totalTracks: number; type: string; url?: string;
};

type ActiveTab = "library" | "discover" | "connections";

function SpotifyIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
    </svg>
  );
}

export default function Home() {
  const { data: session, status } = useSession();
  const [spotify, setSpotify] = useState<SpotifyStatus | null>(null);
  const [nowPlaying, setNowPlaying] = useState<NowPlaying | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [playlistTotal, setPlaylistTotal] = useState(0);
  const [playlistsLoading, setPlaylistsLoading] = useState(false);
  const playlistOffset = useRef(0);
  const [activeTab, setActiveTab] = useState<ActiveTab>("library");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [newPlaylistDesc, setNewPlaylistDesc] = useState("");
  const [newPlaylistPublic, setNewPlaylistPublic] = useState(false);
  const [creating, setCreating] = useState(false);
  const playlistSentinel = useRef<HTMLDivElement>(null);
  const [discoverQuery, setDiscoverQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searchArtists, setSearchArtists] = useState<Artist[]>([]);
  const [searchAlbums, setSearchAlbums] = useState<Album[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [recommendations, setRecommendations] = useState<Track[]>([]);
  const [recsLoading, setRecsLoading] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [drilldown, setDrilldown] = useState<{ type: "artist" | "album"; name: string; image?: string; tracks: Track[] } | null>(null);
  const [drilldownLoading, setDrilldownLoading] = useState(false);

  useEffect(() => {
    fetch("/api/spotify/me")
      .then((r) => r.json())
      .then(setSpotify)
      .catch(() => setSpotify({ linked: false }));
  }, []);

  useEffect(() => {
    if (!spotify?.linked) return;
    const poll = () =>
      fetch("/api/spotify/now-playing")
        .then((r) => r.json())
        .then(setNowPlaying)
        .catch(() => setNowPlaying({ playing: false }));
    poll();
    const interval = setInterval(poll, 5000);
    return () => clearInterval(interval);
  }, [spotify]);

  const loadingRef = useRef(false);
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
    if (!spotify?.linked) return;
    loadMore.current();
  }, [spotify]);

  useEffect(() => {
    const sentinel = playlistSentinel.current;
    if (!sentinel || !spotify?.linked) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore.current();
      },
      { rootMargin: "400px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [spotify, playlists.length, playlistTotal]);

  useEffect(() => {
    if (!spotify?.linked || activeTab !== "discover") return;
    if (recommendations.length > 0) return;
    setRecsLoading(true);
    fetch("/api/spotify/recommendations")
      .then((r) => r.json())
      .then((d) => setRecommendations(d.tracks ?? []))
      .catch(() => {})
      .finally(() => setRecsLoading(false));
  }, [spotify, activeTab]);

  useEffect(() => {
    clearTimeout(searchTimeout.current);
    setDrilldown(null);
    const q = discoverQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchArtists([]);
      setSearchAlbums([]);
      return;
    }
    setSearchLoading(true);
    searchTimeout.current = setTimeout(() => {
      fetch(`/api/spotify/search?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((d) => {
          setSearchResults(d.tracks ?? []);
          setSearchArtists(d.artists ?? []);
          setSearchAlbums(d.albums ?? []);
        })
        .catch((e) => {
          console.error("search fetch error:", e);
          setSearchResults([]);
          setSearchArtists([]);
          setSearchAlbums([]);
        })
        .finally(() => setSearchLoading(false));
    }, 300);
    return () => clearTimeout(searchTimeout.current);
  }, [discoverQuery]);

  const filteredPlaylists = searchQuery.trim()
    ? playlists.filter((p) =>
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.owner.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : playlists;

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

  if (status === "loading") {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
      </div>
    );
  }

  if (!session) {
    redirect("/login");
  }

  return (
    <div className="flex flex-1 flex-col h-full">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-6 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface-hover hover:text-foreground sm:hidden"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
            </svg>
          </button>
          <h1 className="text-lg font-semibold sm:text-xl">qr8ed</h1>
        </div>
        <div className="flex items-center gap-3">
          {session.user?.image && (
            <img
              src={session.user.image}
              alt=""
              className="h-8 w-8 rounded-full"
              referrerPolicy="no-referrer"
            />
          )}
          <span className="hidden text-sm text-muted sm:block">
            {session.user?.name}
          </span>
          <button
            onClick={() => signOut()}
            className="rounded-md px-3 py-1.5 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          activeTab={activeTab}
          setActiveTab={(tab) => setActiveTab(tab as ActiveTab)}
          nowPlaying={nowPlaying}
        />

        {/* Main content */}
        <main className="flex-1 overflow-y-auto">
          {spotify === null ? (
            <div className="flex items-center justify-center h-full">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
            </div>
          ) : !spotify.linked ? (
            <div className="flex flex-col items-center justify-center h-full gap-6">
              <p className="text-muted text-sm">Connect your account to get started</p>
              <a
                href="/api/spotify/link"
                className="inline-flex items-center gap-3 rounded-lg bg-[#1DB954] px-6 py-3 text-sm font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98]"
              >
                <SpotifyIcon className="h-5 w-5" />
                Link Spotify
              </a>
            </div>
          ) : activeTab === "discover" ? (
            /* Discover tab */
            <div className="p-4 sm:p-6">
              {!spotify.linked ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                  <SpotifyIcon className="h-10 w-10 text-muted" />
                  <p className="text-muted text-sm">Connect Spotify to discover music</p>
                  <a
                    href="/api/spotify/link"
                    className="inline-flex items-center gap-3 rounded-lg bg-[#1DB954] px-6 py-3 text-sm font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98]"
                  >
                    <SpotifyIcon className="h-5 w-5" />
                    Link Spotify
                  </a>
                </div>
              ) : (
                <>
                  {/* Search */}
                  <div className="mb-6">
                    <div className="relative max-w-md">
                      <svg
                        className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted pointer-events-none"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                      </svg>
                      <input
                        type="text"
                        placeholder="Search artists, albums, songs..."
                        value={discoverQuery}
                        onChange={(e) => setDiscoverQuery(e.target.value)}
                        className="w-full rounded-lg border border-border bg-surface py-2 pl-9 pr-9 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-accent"
                      />
                      {discoverQuery && (
                        <button
                          onClick={() => setDiscoverQuery("")}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
                        >
                          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Search results */}
                  {discoverQuery.trim() ? (
                    <div>
                      {searchLoading ? (
                        <div className="flex justify-center py-8">
                          <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
                        </div>
                      ) : searchResults.length === 0 && searchArtists.length === 0 && searchAlbums.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 text-muted">
                          <p className="text-sm">No results for &ldquo;{discoverQuery}&rdquo;</p>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-8">
                          {drilldown ? (
                            <div>
                              <button onClick={() => setDrilldown(null)} className="mb-4 flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground">
                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" /></svg>
                                Back to results
                              </button>
                              <div className="mb-4 flex items-center gap-4">
                                {drilldown.image ? (
                                  <img src={drilldown.image} alt="" className={`h-20 w-20 shadow-lg object-cover ${drilldown.type === "artist" ? "rounded-full" : "rounded-lg"}`} />
                                ) : (
                                  <div className={`flex h-20 w-20 items-center justify-center bg-surface text-muted shadow-lg ${drilldown.type === "artist" ? "rounded-full" : "rounded-lg"}`}>
                                    <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" /></svg>
                                  </div>
                                )}
                                <div>
                                  <p className="text-xs text-muted uppercase tracking-wider">{drilldown.type === "artist" ? "Top Tracks" : "Album"}</p>
                                  <h3 className="text-xl font-bold">{drilldown.name}</h3>
                                  <p className="text-xs text-muted">{drilldown.tracks.length} song{drilldown.tracks.length !== 1 && "s"}</p>
                                </div>
                              </div>
                              {drilldownLoading ? (
                                <div className="flex justify-center py-8">
                                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
                                </div>
                              ) : drilldown.tracks.length === 0 ? (
                                <p className="py-6 text-center text-sm text-muted">No tracks found</p>
                              ) : (
                                <div className="flex flex-col gap-0.5">
                                  {drilldown.tracks.map((t) => (
                                    <a key={t.id} href={t.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface-hover">
                                      {t.image ? (
                                        <img src={t.image} alt="" className="h-10 w-10 rounded shrink-0" />
                                      ) : (
                                        <div className="flex h-10 w-10 items-center justify-center rounded bg-surface text-muted shrink-0">
                                          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" /></svg>
                                        </div>
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-medium group-hover:text-accent">{t.name}</p>
                                        <p className="truncate text-xs text-muted">{t.artist} &middot; {t.album}</p>
                                      </div>
                                      <span className="shrink-0 text-xs text-muted">
                                        {Math.floor(t.duration_ms / 60000)}:{String(Math.floor((t.duration_ms % 60000) / 1000)).padStart(2, "0")}
                                      </span>
                                    </a>
                                  ))}
                                </div>
                              )}
                            </div>
                          ) : (
                          <>
                          {/* Artists */}
                          {searchArtists.length > 0 && (
                            <div>
                              <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">Artists</h3>
                              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                                {searchArtists.map((a) => (
                                  <button
                                    key={a.id}
                                    onClick={() => {
                                      setDrilldown({ type: "artist", name: a.name, image: a.image, tracks: [] });
                                      setDrilldownLoading(true);
                                      fetch(`/api/spotify/artists/${a.id}/top-tracks`)
                                        .then((r) => r.json())
                                        .then((d) => setDrilldown({ type: "artist", name: a.name, image: a.image, tracks: d.tracks ?? [] }))
                                        .catch(() => setDrilldown({ type: "artist", name: a.name, image: a.image, tracks: [] }))
                                        .finally(() => setDrilldownLoading(false));
                                    }}
                                    className="group flex flex-col items-center gap-2 rounded-lg p-3 transition-colors hover:bg-surface-hover text-left"
                                  >
                                    {a.image ? (
                                      <img src={a.image} alt="" className="h-24 w-24 rounded-full object-cover shadow-md" />
                                    ) : (
                                      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-surface text-muted shadow-md">
                                        <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                                          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                                        </svg>
                                      </div>
                                    )}
                                    <p className="truncate text-sm font-medium text-center w-full group-hover:text-accent">{a.name}</p>
                                    {a.genres.length > 0 && (
                                      <p className="truncate text-xs text-muted text-center w-full">{a.genres.join(", ")}</p>
                                    )}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Albums */}
                          {searchAlbums.length > 0 && (
                            <div>
                              <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">Albums</h3>
                              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                                {searchAlbums.map((a) => (
                                  <button
                                    key={a.id}
                                    onClick={() => {
                                      setDrilldown({ type: "album", name: a.name, image: a.image, tracks: [] });
                                      setDrilldownLoading(true);
                                      fetch(`/api/spotify/albums/${a.id}/tracks`)
                                        .then((r) => r.json())
                                        .then((d) => setDrilldown({ type: "album", name: a.name, image: a.image ?? d.album?.image, tracks: d.tracks ?? [] }))
                                        .catch(() => setDrilldown({ type: "album", name: a.name, image: a.image, tracks: [] }))
                                        .finally(() => setDrilldownLoading(false));
                                    }}
                                    className="group text-left"
                                  >
                                    <div className="aspect-square overflow-hidden rounded-lg bg-surface shadow-md">
                                      {a.image ? (
                                        <img src={a.image} alt="" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105" />
                                      ) : (
                                        <div className="flex h-full w-full items-center justify-center text-muted">
                                          <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
                                          </svg>
                                        </div>
                                      )}
                                    </div>
                                    <p className="mt-2 truncate text-sm font-medium group-hover:text-accent">{a.name}</p>
                                    <p className="truncate text-xs text-muted">{a.artist} &middot; {a.releaseDate?.slice(0, 4)} &middot; {a.type}</p>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Songs */}
                          {searchResults.length > 0 && (
                            <div>
                              <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">Songs</h3>
                              <div className="flex flex-col gap-0.5">
                                {searchResults.map((t) => (
                                  <a
                                    key={t.id}
                                    href={t.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="group flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface-hover"
                                  >
                                    {t.image ? (
                                      <img src={t.image} alt="" className="h-10 w-10 rounded shrink-0" />
                                    ) : (
                                      <div className="flex h-10 w-10 items-center justify-center rounded bg-surface text-muted shrink-0">
                                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
                                        </svg>
                                      </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <p className="truncate text-sm font-medium group-hover:text-accent">{t.name}</p>
                                      <p className="truncate text-xs text-muted">{t.artist} &middot; {t.album}</p>
                                    </div>
                                    <span className="shrink-0 text-xs text-muted">
                                      {Math.floor(t.duration_ms / 60000)}:{String(Math.floor((t.duration_ms % 60000) / 1000)).padStart(2, "0")}
                                    </span>
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}
                          </>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Recommendations */
                    <div>
                      <div className="mb-4 flex items-center justify-between">
                        <h2 className="text-lg font-semibold">Recommended for you</h2>
                        <button
                          onClick={() => {
                            setRecommendations([]);
                            setRecsLoading(true);
                            fetch("/api/spotify/recommendations")
                              .then((r) => r.json())
                              .then((d) => setRecommendations(d.tracks ?? []))
                              .catch(() => {})
                              .finally(() => setRecsLoading(false));
                          }}
                          className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
                        >
                          Refresh
                        </button>
                      </div>
                      {recsLoading ? (
                        <div className="flex justify-center py-8">
                          <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
                        </div>
                      ) : recommendations.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 text-muted">
                          <p className="text-sm">Listen to more music so we can recommend tracks</p>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1">
                          {recommendations.map((t) => (
                            <a
                              key={t.id}
                              href={t.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface-hover"
                            >
                              {t.image ? (
                                <img src={t.image} alt="" className="h-10 w-10 rounded" />
                              ) : (
                                <div className="flex h-10 w-10 items-center justify-center rounded bg-surface text-muted">
                                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
                                  </svg>
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium group-hover:text-accent">{t.name}</p>
                                <p className="truncate text-xs text-muted">{t.artist} &middot; {t.album}</p>
                              </div>
                              <span className="shrink-0 text-xs text-muted">
                                {Math.floor(t.duration_ms / 60000)}:{String(Math.floor((t.duration_ms % 60000) / 1000)).padStart(2, "0")}
                              </span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          ) : activeTab === "connections" ? (
            /* Connections tab */
            <div className="p-4 sm:p-6">
              <h2 className="text-lg font-semibold mb-6">Connections</h2>
              <div className="flex flex-col gap-4 max-w-lg">
                {/* Spotify connection card */}
                <div className="flex items-center justify-between rounded-xl border border-border bg-surface p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1DB954]/10">
                      <SpotifyIcon className="h-5 w-5 text-[#1DB954]" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Spotify</p>
                      {spotify.linked ? (
                        <p className="text-xs text-muted">Connected as <strong className="text-foreground">{spotify.display_name}</strong></p>
                      ) : (
                        <p className="text-xs text-muted">Not connected</p>
                      )}
                    </div>
                  </div>
                  {spotify.linked ? (
                    <div className="flex items-center gap-2">
                      <a
                        href="/api/spotify/link"
                        className="rounded-lg border border-[#1DB954]/30 px-3 py-1.5 text-xs font-medium text-[#1DB954] transition-colors hover:bg-[#1DB954]/10"
                      >
                        Reconnect
                      </a>
                      <button
                        onClick={() => {
                          fetch("/api/spotify/unlink", { method: "POST" }).then(() => {
                            setSpotify({ linked: false });
                            setPlaylists([]);
                            setPlaylistTotal(0);
                          });
                        }}
                        className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
                      >
                        Unlink
                      </button>
                    </div>
                  ) : (
                    <a
                      href="/api/spotify/link"
                      className="rounded-lg bg-[#1DB954] px-4 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
                    >
                      Connect
                    </a>
                  )}
                </div>

              </div>
            </div>
          ) : (
            /* Music library tab (default) */
            <div className="p-4 sm:p-6">
              {!spotify.linked ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                  <SpotifyIcon className="h-10 w-10 text-muted" />
                  <p className="text-muted text-sm">Connect Spotify to see your music library</p>
                  <a
                    href="/api/spotify/link"
                    className="inline-flex items-center gap-3 rounded-lg bg-[#1DB954] px-6 py-3 text-sm font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98]"
                  >
                    <SpotifyIcon className="h-5 w-5" />
                    Link Spotify
                  </a>
                </div>
              ) : (
                <>
                  {/* Playlists header with search and create */}
                  <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-baseline gap-2">
                      <h2 className="text-lg font-semibold">Playlists</h2>
                      {playlistTotal > 0 && (
                        <span className="text-xs text-muted">{playlistTotal} total</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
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
                </>
              )}
            </div>
          )}
        </main>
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
    </div>
  );
}
