"use client";

import { useSession, signOut } from "next-auth/react";
import { redirect, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Sidebar from "@/components/sidebar";

type SpotifyStatus = { linked: false } | { linked: true; display_name: string; image?: string };
type LastPlayed = { name: string; artist: string; album?: string; image?: string; url?: string };
type NowPlaying =
  | { playing: false; paused?: false; lastPlayed?: LastPlayed }
  | { playing: true; paused?: false; name: string; artist: string; album: string; image?: string; progress_ms: number; duration_ms: number; url?: string; context?: { type: string; name?: string; id?: string; url?: string } }
  | { playing: false; paused: true; name: string; artist: string; album: string; image?: string; progress_ms: number; duration_ms: number; url?: string; context?: { type: string; name?: string; id?: string; url?: string } };

type SpotifyLinked = Extract<SpotifyStatus, { linked: true }>;

export type { SpotifyStatus, SpotifyLinked, NowPlaying };

export function SpotifyIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
    </svg>
  );
}

export default function AppShell({ children }: { children: (props: { spotify: SpotifyLinked; nowPlaying: NowPlaying | null }) => React.ReactNode }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const [spotify, setSpotify] = useState<SpotifyStatus | null>(null);
  const [nowPlaying, setNowPlaying] = useState<NowPlaying | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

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

  const activeTab = pathname === "/discover" ? "discover" : pathname === "/connections" ? "connections" : pathname === "/friends" ? "friends" : pathname === "/library" ? "library" : pathname === "/" ? "home" : "library";

  return (
    <div className="flex flex-1 flex-col h-full">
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
          nowPlaying={nowPlaying}
        />

        <main className="flex-1 overflow-y-auto">
          {spotify === null ? (
            <div className="flex items-center justify-center h-full">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
            </div>
          ) : !spotify.linked ? (
            <div className="flex flex-col items-center justify-center h-full gap-6">
              {typeof window !== "undefined" && new URLSearchParams(window.location.search).get("spotify") === "error" && (
                <p className="text-red-400 text-sm">Something went wrong linking Spotify. Please try again.</p>
              )}
              <p className="text-muted text-sm">Connect your account to get started</p>
              <a
                href="/api/spotify/link"
                className="inline-flex items-center gap-3 rounded-lg bg-[#1DB954] px-6 py-3 text-sm font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98]"
              >
                <SpotifyIcon className="h-5 w-5" />
                Link Spotify
              </a>
            </div>
          ) : (
            children({ spotify, nowPlaying })
          )}
        </main>
      </div>
    </div>
  );
}
