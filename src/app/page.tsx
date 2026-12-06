"use client";

import Link from "next/link";
import AppShell, { SpotifyIcon } from "@/components/app-shell";
import type { NowPlaying } from "@/components/app-shell";

function NowPlayingHero({ nowPlaying }: { nowPlaying: NowPlaying | null }) {
  if (!nowPlaying || (!nowPlaying.playing && !nowPlaying.paused)) return null;
  if (!nowPlaying.playing && !nowPlaying.paused) return null;
  const np = nowPlaying as Extract<NowPlaying, { playing: true }> | Extract<NowPlaying, { paused: true }>;

  return (
    <a
      href={np.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center gap-5 rounded-2xl border border-border bg-surface p-5 transition-colors hover:bg-surface-hover"
    >
      {np.image ? (
        <img src={np.image} alt="" className="h-20 w-20 rounded-lg shadow-lg" />
      ) : (
        <div className="flex h-20 w-20 items-center justify-center rounded-lg bg-background text-muted shadow-lg">
          <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
          </svg>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          {np.paused ? (
            <span className="text-xs font-medium text-muted">Paused</span>
          ) : (
            <>
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1DB954] opacity-40" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#1DB954]" />
              </span>
              <span className="text-xs font-medium text-[#1DB954]">Now playing</span>
            </>
          )}
        </div>
        <p className="truncate text-lg font-bold group-hover:text-accent">{np.name}</p>
        <p className="truncate text-sm text-muted">{np.artist} &middot; {np.album}</p>
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-border">
          <div
            className={`h-full rounded-full ${np.paused ? "bg-muted" : "bg-[#1DB954]"}`}
            style={{ width: `${(np.progress_ms / np.duration_ms) * 100}%` }}
          />
        </div>
      </div>
    </a>
  );
}

export default function Home() {
  return (
    <AppShell>
      {({ spotify, nowPlaying }) => (
        <div className="flex flex-col items-center px-4 py-10 sm:px-6 sm:py-16">
          <div className="w-full max-w-2xl">
            {/* Greeting */}
            <div className="mb-10 text-center">
              <h1 className="text-3xl font-bold sm:text-4xl">
                Welcome back{spotify.display_name ? `, ${spotify.display_name.split(" ")[0]}` : ""}
              </h1>
              <p className="mt-2 text-sm text-muted">Your music, your way.</p>
            </div>

            {/* Now playing card */}
            <div className="mb-8">
              <NowPlayingHero nowPlaying={nowPlaying} />
            </div>

            {/* Quick links */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Link
                href="/library"
                className="group flex flex-col items-center gap-3 rounded-2xl border border-border bg-surface p-6 transition-colors hover:border-accent/40 hover:bg-surface-hover"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z" />
                  </svg>
                </div>
                <div className="text-center">
                  <p className="text-sm font-semibold group-hover:text-accent">Library</p>
                  <p className="text-xs text-muted">Your playlists</p>
                </div>
              </Link>

              <Link
                href="/discover"
                className="group flex flex-col items-center gap-3 rounded-2xl border border-border bg-surface p-6 transition-colors hover:border-accent/40 hover:bg-surface-hover"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                  </svg>
                </div>
                <div className="text-center">
                  <p className="text-sm font-semibold group-hover:text-accent">Discover</p>
                  <p className="text-xs text-muted">Search & explore</p>
                </div>
              </Link>

              <Link
                href="/friends"
                className="group flex flex-col items-center gap-3 rounded-2xl border border-border bg-surface p-6 transition-colors hover:border-accent/40 hover:bg-surface-hover"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
                  </svg>
                </div>
                <div className="text-center">
                  <p className="text-sm font-semibold group-hover:text-accent">Friends</p>
                  <p className="text-xs text-muted">See what friends play</p>
                </div>
              </Link>

              <Link
                href="/connections"
                className="group flex flex-col items-center gap-3 rounded-2xl border border-border bg-surface p-6 transition-colors hover:border-accent/40 hover:bg-surface-hover"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10 text-accent">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m9.86-9.86a4.5 4.5 0 00-6.364 6.364l4.5 4.5a4.5 4.5 0 006.364-6.364l-1.757-1.757" />
                  </svg>
                </div>
                <div className="text-center">
                  <p className="text-sm font-semibold group-hover:text-accent">Connections</p>
                  <p className="text-xs text-muted">Linked accounts</p>
                </div>
              </Link>
            </div>

            {/* Spotify badge */}
            <div className="mt-10 flex justify-center">
              <div className="flex items-center gap-2 rounded-full border border-border px-4 py-2">
                <SpotifyIcon className="h-4 w-4 text-[#1DB954]" />
                <span className="text-xs text-muted">Connected as <strong className="text-foreground">{spotify.display_name}</strong></span>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
