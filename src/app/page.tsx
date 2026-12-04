"use client";

import { useSession, signOut } from "next-auth/react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type SpotifyStatus = { linked: false } | { linked: true; display_name: string; image?: string };
type NowPlaying =
  | { playing: false }
  | { playing: true; name: string; artist: string; album: string; image?: string; progress_ms: number; duration_ms: number; url?: string };
type Playlist = { id: string; name: string; image?: string; tracks: number; owner: string; url?: string };

type SteamStatus = { linked: false } | { linked: true; display_name: string; image?: string };
type SteamNowPlaying =
  | { playing: false }
  | { playing: true; game: string; gameId: string; image: string; url: string; profileUrl?: string };
type SteamGame = {
  id: number; name: string; image: string; icon: string | null;
  playtimeForever: number; playtime2Weeks: number; lastPlayed: number; url: string;
};

type ActiveTab = "library" | "gaming" | "connections";

function SpotifyIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
    </svg>
  );
}

function SteamIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 12-5.373 12-12s-5.373-12-12-12zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z" />
    </svg>
  );
}

export default function Home() {
  const { data: session, status } = useSession();
  const [spotify, setSpotify] = useState<SpotifyStatus | null>(null);
  const [nowPlaying, setNowPlaying] = useState<NowPlaying | null>(null);
  const [steam, setSteam] = useState<SteamStatus | null>(null);
  const [steamPlaying, setSteamPlaying] = useState<SteamNowPlaying | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [playlistTotal, setPlaylistTotal] = useState(0);
  const [playlistsLoading, setPlaylistsLoading] = useState(false);
  const playlistOffset = useRef(0);
  const [steamGames, setSteamGames] = useState<SteamGame[]>([]);
  const [steamGamesTotal, setSteamGamesTotal] = useState(0);
  const [steamGamesLoading, setSteamGamesLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("library");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [newPlaylistDesc, setNewPlaylistDesc] = useState("");
  const [newPlaylistPublic, setNewPlaylistPublic] = useState(false);
  const [creating, setCreating] = useState(false);
  const playlistSentinel = useRef<HTMLDivElement>(null);
  const gameSentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/spotify/me")
      .then((r) => r.json())
      .then(setSpotify)
      .catch(() => setSpotify({ linked: false }));
    fetch("/api/steam/me")
      .then((r) => r.json())
      .then(setSteam)
      .catch(() => setSteam({ linked: false }));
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

  useEffect(() => {
    if (!steam?.linked) return;
    const poll = () =>
      fetch("/api/steam/now-playing")
        .then((r) => r.json())
        .then(setSteamPlaying)
        .catch(() => setSteamPlaying({ playing: false }));
    poll();
    const interval = setInterval(poll, 15000);
    return () => clearInterval(interval);
  }, [steam]);

  const loadMore = useRef<() => void>(() => {});
  loadMore.current = () => {
    if (playlistsLoading) return;
    if (playlistTotal > 0 && playlistOffset.current >= playlistTotal) return;
    setPlaylistsLoading(true);
    const off = playlistOffset.current;
    fetch(`/api/spotify/playlists?offset=${off}&limit=18`)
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
      .finally(() => setPlaylistsLoading(false));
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
      { rootMargin: "200px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [spotify, playlists.length, playlistTotal]);

  const loadMoreGames = useRef<() => void>(() => {});
  loadMoreGames.current = () => {
    if (steamGamesLoading) return;
    if (steamGames.length > 0 && steamGames.length >= steamGamesTotal) return;
    setSteamGamesLoading(true);
    fetch(`/api/steam/games?offset=${steamGames.length}&limit=18`)
      .then((r) => r.json())
      .then((d) => {
        setSteamGames((prev) => [...prev, ...d.games]);
        setSteamGamesTotal(d.total);
      })
      .catch(() => {})
      .finally(() => setSteamGamesLoading(false));
  };

  useEffect(() => {
    if (!steam?.linked || activeTab !== "gaming") return;
    if (steamGames.length === 0) loadMoreGames.current();
  }, [steam, activeTab]);

  useEffect(() => {
    const sentinel = gameSentinel.current;
    if (!sentinel || !steam?.linked || activeTab !== "gaming") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMoreGames.current();
      },
      { rootMargin: "200px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [steam, activeTab, steamGames.length, steamGamesTotal]);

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
        {/* Sidebar - mobile overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-20 bg-black/50 sm:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={`
            fixed inset-y-0 left-0 z-30 w-56 border-r border-border bg-background pt-14 transition-transform sm:static sm:z-auto sm:pt-0 sm:translate-x-0
            ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
          `}
        >
          <nav className="flex flex-col gap-1 p-3">
            {/* Music */}
            <div>
              <div className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-foreground">
                <svg className="h-4 w-4 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
                </svg>
                Music
              </div>
              <div className="ml-4 flex flex-col gap-0.5">
                <button
                  onClick={() => setActiveTab("library")}
                  className={`flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm transition-colors ${activeTab === "library" ? "bg-surface text-foreground" : "text-muted hover:bg-surface-hover hover:text-foreground"}`}
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
                  </svg>
                  Library
                </button>
              </div>
            </div>

            {/* Gaming */}
            <div>
              <div className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-foreground">
                <svg className="h-4 w-4 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 6.087c0-.355.186-.676.401-.959.221-.29.349-.634.349-1.003 0-1.036-1.007-1.875-2.25-1.875s-2.25.84-2.25 1.875c0 .369.128.713.349 1.003.215.283.401.604.401.959v0a.64.64 0 01-.657.643 48.39 48.39 0 01-4.163-.3c.186 1.613.293 3.25.315 4.907a.656.656 0 01-.658.663v0c-.355 0-.676-.186-.959-.401a1.647 1.647 0 00-1.003-.349c-1.036 0-1.875 1.007-1.875 2.25s.84 2.25 1.875 2.25c.369 0 .713-.128 1.003-.349.283-.215.604-.401.959-.401v0c.31 0 .555.26.532.57a48.039 48.039 0 01-.642 5.056c1.518.19 3.058.309 4.616.354a.64.64 0 00.657-.643v0c0-.355-.186-.676-.401-.959a1.647 1.647 0 01-.349-1.003c0-1.035 1.008-1.875 2.25-1.875 1.243 0 2.25.84 2.25 1.875 0 .369-.128.713-.349 1.003-.215.283-.4.604-.4.959v0c0 .333.277.599.61.58a48.1 48.1 0 005.427-.63 48.05 48.05 0 00.582-4.717.532.532 0 00-.533-.57v0c-.355 0-.676.186-.959.401-.29.221-.634.349-1.003.349-1.035 0-1.875-1.007-1.875-2.25s.84-2.25 1.875-2.25c.37 0 .713.128 1.003.349.283.215.604.401.96.401v0a.656.656 0 00.658-.663 48.422 48.422 0 00-.37-5.36c-1.886.342-3.81.574-5.766.689a.578.578 0 01-.61-.58v0z" />
                </svg>
                Gaming
              </div>
              <div className="ml-4 flex flex-col gap-0.5">
                <button
                  onClick={() => setActiveTab("gaming")}
                  className={`flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm transition-colors ${activeTab === "gaming" ? "bg-surface text-foreground" : "text-muted hover:bg-surface-hover hover:text-foreground"}`}
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
                  </svg>
                  Library
                </button>
              </div>
            </div>

            {/* Connections */}
            <button
              onClick={() => setActiveTab("connections")}
              className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${activeTab === "connections" ? "bg-surface text-foreground" : "text-muted hover:bg-surface-hover hover:text-foreground"}`}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m9.86-9.86a4.5 4.5 0 00-6.364 6.364l4.5 4.5a4.5 4.5 0 006.364-6.364l-1.757-1.757" />
              </svg>
              Connections
            </button>
          </nav>

          {/* Now playing in sidebar footer */}
          {(nowPlaying?.playing || steamPlaying?.playing) && (
            <div className="absolute bottom-0 left-0 right-0 border-t border-border p-3 space-y-2">
              {nowPlaying?.playing && (
                <a
                  href={nowPlaying.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface-hover"
                >
                  {nowPlaying.image && (
                    <img src={nowPlaying.image} alt="" className="h-10 w-10 rounded" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">{nowPlaying.name}</p>
                    <p className="truncate text-xs text-muted">{nowPlaying.artist}</p>
                    <div className="mt-1 h-0.5 w-full overflow-hidden rounded-full bg-border">
                      <div
                        className="h-full rounded-full bg-[#1DB954]"
                        style={{ width: `${(nowPlaying.progress_ms / nowPlaying.duration_ms) * 100}%` }}
                      />
                    </div>
                  </div>
                </a>
              )}
              {steamPlaying?.playing && (
                <a
                  href={steamPlaying.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface-hover"
                >
                  <img src={steamPlaying.image} alt="" className="h-10 w-10 rounded" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <SteamIcon className="h-3 w-3 shrink-0 text-[#66c0f4]" />
                      <p className="truncate text-xs font-semibold">{steamPlaying.game}</p>
                    </div>
                    <p className="text-xs text-muted">In-game</p>
                  </div>
                </a>
              )}
            </div>
          )}
        </aside>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto">
          {(spotify === null || steam === null) ? (
            <div className="flex items-center justify-center h-full">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
            </div>
          ) : !spotify.linked && !steam.linked ? (
            <div className="flex flex-col items-center justify-center h-full gap-6">
              <p className="text-muted text-sm">Connect your accounts to get started</p>
              <div className="flex flex-col items-center gap-3">
                <a
                  href="/api/spotify/link"
                  className="inline-flex items-center gap-3 rounded-lg bg-[#1DB954] px-6 py-3 text-sm font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98]"
                >
                  <SpotifyIcon className="h-5 w-5" />
                  Link Spotify
                </a>
                <a
                  href="/api/steam/link"
                  className="inline-flex items-center gap-3 rounded-lg bg-[#171a21] px-6 py-3 text-sm font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98]"
                >
                  <SteamIcon className="h-5 w-5" />
                  Link Steam
                </a>
              </div>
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

                {/* Steam connection card */}
                <div className="flex items-center justify-between rounded-xl border border-border bg-surface p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#66c0f4]/10">
                      <SteamIcon className="h-5 w-5 text-[#66c0f4]" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Steam</p>
                      {steam.linked ? (
                        <p className="text-xs text-muted">Connected as <strong className="text-foreground">{steam.display_name}</strong></p>
                      ) : (
                        <p className="text-xs text-muted">Not connected</p>
                      )}
                    </div>
                  </div>
                  {steam.linked ? (
                    <span className="rounded-full bg-[#66c0f4]/10 px-3 py-1 text-xs font-medium text-[#66c0f4]">Connected</span>
                  ) : (
                    <a
                      href="/api/steam/link"
                      className="rounded-lg bg-[#171a21] px-4 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
                    >
                      Connect
                    </a>
                  )}
                </div>
              </div>
            </div>
          ) : activeTab === "gaming" ? (
            /* Gaming library tab */
            <div className="p-4 sm:p-6">
              {!steam.linked ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                  <SteamIcon className="h-10 w-10 text-muted" />
                  <p className="text-muted text-sm">Connect Steam to see your game library</p>
                  <a
                    href="/api/steam/link"
                    className="inline-flex items-center gap-3 rounded-lg bg-[#171a21] px-6 py-3 text-sm font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98]"
                  >
                    <SteamIcon className="h-5 w-5" />
                    Link Steam
                  </a>
                </div>
              ) : (
                <>
                  <div className="mb-4 flex items-baseline justify-between">
                    <h2 className="text-lg font-semibold">Games</h2>
                    {steamGamesTotal > 0 && (
                      <span className="text-xs text-muted">{steamGamesTotal} total</span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {steamGames.map((g) => (
                      <a
                        key={g.id}
                        href={g.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex gap-3 rounded-xl border border-border bg-surface p-3 transition-colors hover:bg-surface-hover"
                      >
                        <img
                          src={g.image}
                          alt=""
                          className="h-16 w-28 shrink-0 rounded-lg object-cover"
                        />
                        <div className="min-w-0 flex-1 flex flex-col justify-center">
                          <p className="truncate text-sm font-medium group-hover:text-accent">{g.name}</p>
                          <p className="text-xs text-muted mt-0.5">
                            {g.playtimeForever >= 60
                              ? `${Math.round(g.playtimeForever / 60)}h played`
                              : g.playtimeForever > 0
                                ? `${g.playtimeForever}m played`
                                : "Never played"}
                          </p>
                          {g.playtime2Weeks > 0 && (
                            <p className="text-xs text-[#66c0f4] mt-0.5">
                              {Math.round(g.playtime2Weeks / 60)}h last 2 weeks
                            </p>
                          )}
                        </div>
                      </a>
                    ))}
                  </div>

                  {steamGamesLoading && (
                    <div className="flex justify-center py-8">
                      <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
                    </div>
                  )}
                  {steamGames.length === 0 && !steamGamesLoading && (
                    <div className="flex flex-col items-center justify-center py-12 text-muted">
                      <p className="text-sm">No games found</p>
                    </div>
                  )}
                  <div ref={gameSentinel} />
                </>
              )}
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
