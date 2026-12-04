"use client";

import { useSession, signOut } from "next-auth/react";
import { redirect } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type SpotifyStatus = { linked: false } | { linked: true; display_name: string; image?: string };
type NowPlaying =
  | { playing: false }
  | { playing: true; name: string; artist: string; album: string; image?: string; progress_ms: number; duration_ms: number; url?: string };
type Playlist = { id: string; name: string; image?: string; tracks: number; owner: string; url?: string };

export default function Home() {
  const { data: session, status } = useSession();
  const [spotify, setSpotify] = useState<SpotifyStatus | null>(null);
  const [nowPlaying, setNowPlaying] = useState<NowPlaying | null>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [playlistTotal, setPlaylistTotal] = useState(0);
  const [playlistsLoading, setPlaylistsLoading] = useState(false);
  const playlistSentinel = useRef<HTMLDivElement>(null);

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

  const loadMore = useRef<() => void>(() => {});
  loadMore.current = () => {
    if (playlistsLoading) return;
    if (playlists.length > 0 && playlists.length >= playlistTotal) return;
    setPlaylistsLoading(true);
    fetch(`/api/spotify/playlists?offset=${playlists.length}&limit=12`)
      .then((r) => r.json())
      .then((d) => {
        setPlaylists((prev) => [...prev, ...d.playlists]);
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
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-6">
        <h1 className="text-lg font-semibold sm:text-xl">qr8ed</h1>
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

      <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-2xl space-y-8">
          <div className="text-center space-y-2">
            <p className="text-2xl font-semibold sm:text-3xl">
              Welcome, {session.user?.name?.split(" ")[0]}
            </p>
            <p className="text-muted text-sm sm:text-base">
              qr8ed is coming soon.
            </p>
          </div>

          {spotify === null ? (
            <div className="h-12" />
          ) : spotify.linked ? (
            <div className="space-y-6">
              <div className="flex justify-center">
                <div className="inline-flex items-center gap-3 rounded-lg border border-border bg-surface px-5 py-3">
                  <svg className="h-5 w-5 text-[#1DB954]" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                  </svg>
                  <span className="text-sm">
                    Spotify linked as <strong>{spotify.display_name}</strong>
                  </span>
                </div>
              </div>

              {nowPlaying?.playing && (
                <a
                  href={nowPlaying.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mx-auto flex max-w-xs items-center gap-4 rounded-lg border border-border bg-surface p-3 text-left transition-colors hover:bg-surface-hover"
                >
                  {nowPlaying.image && (
                    <img
                      src={nowPlaying.image}
                      alt=""
                      className="h-14 w-14 rounded-md"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#1DB954]">Now playing</p>
                    <p className="truncate text-sm font-semibold">{nowPlaying.name}</p>
                    <p className="truncate text-xs text-muted">{nowPlaying.artist}</p>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-border">
                      <div
                        className="h-full rounded-full bg-[#1DB954]"
                        style={{ width: `${(nowPlaying.progress_ms / nowPlaying.duration_ms) * 100}%` }}
                      />
                    </div>
                  </div>
                </a>
              )}

              {(playlists.length > 0 || playlistsLoading) && (
                <div className="space-y-3">
                  <h2 className="text-sm font-semibold text-muted uppercase tracking-wider">
                    Your Playlists
                    {playlistTotal > 0 && (
                      <span className="ml-2 text-xs font-normal normal-case">{playlists.length} of {playlistTotal}</span>
                    )}
                  </h2>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {playlists.map((p) => (
                      <a
                        key={p.id}
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3 transition-colors hover:bg-surface-hover"
                      >
                        {p.image ? (
                          <img src={p.image} alt="" className="h-12 w-12 rounded" />
                        ) : (
                          <div className="flex h-12 w-12 items-center justify-center rounded bg-border text-muted">
                            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
                            </svg>
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{p.name}</p>
                          <p className="text-xs text-muted">
                            {p.tracks} track{p.tracks !== 1 && "s"} · {p.owner}
                          </p>
                        </div>
                      </a>
                    ))}
                  </div>
                  {playlistsLoading && (
                    <div className="flex justify-center py-4">
                      <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
                    </div>
                  )}
                  <div ref={playlistSentinel} />
                </div>
              )}
            </div>
          ) : (
            <div className="flex justify-center">
              <a
                href="/api/spotify/link"
                className="inline-flex items-center gap-3 rounded-lg bg-[#1DB954] px-6 py-3 text-sm font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98] sm:text-base"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                </svg>
                Link Spotify
              </a>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
