"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/app-shell";

type PlayingSession = {
  track: string;
  artist: string;
  album: string | null;
  device: string | null;
  app: string | null;
  source: string;
  timestamp: string;
};

type HistoryEntry = PlayingSession & { id: string };

type DesktopSession = {
  track: string;
  artist: string;
  album: string | null;
  app: string;
};

declare global {
  interface Window {
    deviceConnector?: {
      getScrobblerStatus: () => Promise<{
        enabled: boolean;
        nowPlaying: string;
        sessions: DesktopSession[];
      }>;
      toggleScrobbler: () => Promise<boolean>;
      platform: string;
    };
  }
}

const SOURCE_LABELS: Record<string, string> = {
  "device-connector": "Desktop App",
  scrobbler: "API",
  web: "Web",
};

function sourceLabel(source: string) {
  return SOURCE_LABELS[source] ?? source;
}

function timeAgo(ts: string) {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function Home() {
  const { data: session } = useSession();
  const firstName = session?.user?.name?.split(" ")[0];
  const [playing, setPlaying] = useState<PlayingSession[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [desktopSessions, setDesktopSessions] = useState<DesktopSession[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchActivity = useCallback(() => {
    fetch("/api/scrobble/activity")
      .then((r) => r.json())
      .then((d) => {
        setPlaying(d.playing ?? []);
        setHistory(d.history ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchActivity();
    const interval = setInterval(fetchActivity, 10000);
    return () => clearInterval(interval);
  }, [fetchActivity]);

  useEffect(() => {
    if (!window.deviceConnector) return;
    const poll = () => {
      window.deviceConnector!.getScrobblerStatus().then((status) => {
        setDesktopSessions(status.sessions ?? []);
      });
    };
    poll();
    const interval = setInterval(poll, 5000);
    return () => clearInterval(interval);
  }, []);

  const isDesktop = typeof window !== "undefined" && !!window.deviceConnector;

  return (
    <AppShell>
      <div className="flex flex-col items-center px-4 py-10 sm:px-6 sm:py-16">
        <div className="w-full max-w-2xl">
          <div className="mb-10 text-center">
            <h1 className="text-3xl font-bold sm:text-4xl">
              Welcome back{firstName ? `, ${firstName}` : ""}
            </h1>
            <p className="mt-2 text-sm text-muted">Your music, your way.</p>
          </div>

          {/* Now Playing */}
          <NowPlaying
            playing={playing}
            desktopSessions={desktopSessions}
            isDesktop={isDesktop}
            loading={loading}
          />

          {/* Recent History */}
          {history.length > 0 && (
            <div className="mb-10">
              <h2 className="mb-3 text-sm font-semibold text-muted">
                Recent Scrobbles
              </h2>
              <div className="rounded-xl border border-border bg-surface divide-y divide-border">
                {history.slice(0, 10).map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">
                        {h.track}
                      </p>
                      <p className="text-xs text-muted truncate">
                        {h.artist}
                        {h.album && ` — ${h.album}`}
                      </p>
                    </div>
                    <div className="ml-4 shrink-0 text-right">
                      <p className="text-xs text-muted">{timeAgo(h.timestamp)}</p>
                      <p className="text-[10px] text-muted/60">
                        {h.app ?? sourceLabel(h.source)}
                        {h.device && ` · ${h.device}`}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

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
        </div>
      </div>
    </AppShell>
  );
}

function NowPlaying({
  playing,
  desktopSessions,
  isDesktop,
  loading,
}: {
  playing: PlayingSession[];
  desktopSessions: DesktopSession[];
  isDesktop: boolean;
  loading: boolean;
}) {
  const hasAnything = playing.length > 0 || desktopSessions.length > 0;

  if (loading) {
    return (
      <div className="mb-10">
        <h2 className="mb-3 text-sm font-semibold text-muted">Now Playing</h2>
        <div className="flex justify-center rounded-xl border border-border bg-surface py-8">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
        </div>
      </div>
    );
  }

  if (!hasAnything) {
    return (
      <div className="mb-10">
        <h2 className="mb-3 text-sm font-semibold text-muted">Now Playing</h2>
        <div className="flex flex-col items-center rounded-xl border border-border bg-surface py-8 text-center">
          <svg className="mb-2 h-8 w-8 text-muted/40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
          </svg>
          <p className="text-sm text-muted">Nothing playing right now</p>
          <p className="mt-1 text-xs text-muted/60">
            {isDesktop
              ? "Play something — the scrobbler will pick it up"
              : "Use the Device Connector to scrobble what you play"}
          </p>
        </div>
      </div>
    );
  }

  const desktopKeys = new Set(
    desktopSessions.map((s) => `${s.track}|${s.artist}|${s.app}`)
  );

  const serverOnly = playing.filter(
    (s) => !desktopKeys.has(`${s.track}|${s.artist}|${s.app ?? ""}`)
  );

  return (
    <div className="mb-10">
      <h2 className="mb-3 text-sm font-semibold text-muted">Now Playing</h2>
      <div className="flex flex-col gap-3">
        {desktopSessions.map((s, i) => (
          <NowPlayingCard
            key={`desktop-${i}`}
            track={s.track}
            artist={s.artist}
            album={s.album}
            app={s.app}
            device="This device"
            live
          />
        ))}
        {serverOnly.map((s, i) => (
          <NowPlayingCard
            key={`server-${i}`}
            track={s.track}
            artist={s.artist}
            album={s.album}
            app={s.app}
            device={s.device}
            source={s.source}
            live
          />
        ))}
      </div>
    </div>
  );
}

function NowPlayingCard({
  track,
  artist,
  album,
  app,
  device,
  source,
  live,
}: {
  track: string;
  artist: string;
  album: string | null;
  app: string | null;
  device: string | null;
  source?: string;
  live?: boolean;
}) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-accent/20 bg-accent/5 p-4">
      <div className="relative shrink-0">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-accent/10">
          <svg className="h-6 w-6 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
          </svg>
        </div>
        {live && (
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1DB954] opacity-40" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-[#1DB954]" />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold truncate">{track}</p>
        <p className="text-xs text-muted truncate">
          {artist}
          {album && ` — ${album}`}
        </p>
        <div className="mt-1 flex items-center gap-2">
          {app && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
              <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z" />
              </svg>
              {app}
            </span>
          )}
          {(device || source) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
              <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25A2.25 2.25 0 015.25 3h13.5A2.25 2.25 0 0121 5.25z" />
              </svg>
              {device ?? sourceLabel(source!)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
