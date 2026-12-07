"use client";

import { useEffect, useState, useCallback } from "react";

type PlayingSession = {
  track: string;
  artist: string;
  album: string | null;
  image: string | null;
  device: string | null;
  app: string | null;
  source: string;
  timestamp: string;
};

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

export default function NowPlayingBar() {
  const [playing, setPlaying] = useState<PlayingSession[]>([]);
  const [desktopSessions, setDesktopSessions] = useState<DesktopSession[]>([]);

  const fetchActivity = useCallback(() => {
    fetch("/api/scrobble/activity")
      .then((r) => r.json())
      .then((d) => {
        setPlaying(d.playing ?? []);
      })
      .catch(() => {});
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

  const desktopKeys = new Set(
    desktopSessions.map((s) => `${s.track}|${s.artist}|${s.app}`)
  );

  const serverOnly = playing.filter(
    (s) => !desktopKeys.has(`${s.track}|${s.artist}|${s.app ?? ""}`)
  );

  const allSessions = [
    ...desktopSessions.map((s) => ({
      track: s.track,
      artist: s.artist,
      album: s.album,
      image: null as string | null,
      app: s.app,
      device: "This device" as string | null,
      source: undefined as string | undefined,
    })),
    ...serverOnly.map((s) => ({
      track: s.track,
      artist: s.artist,
      album: s.album,
      image: s.image,
      app: s.app,
      device: s.device,
      source: s.source,
    })),
  ];

  if (allSessions.length === 0) return null;

  const current = allSessions[0];

  return (
    <div className="shrink-0 border-t border-accent/20 bg-accent/5 px-4 py-2.5 sm:px-6">
      <div className="flex items-center gap-3">
        <div className="relative shrink-0">
          {current.image ? (
            <img
              src={current.image}
              alt=""
              className="h-10 w-10 rounded-lg object-cover"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
              <svg className="h-5 w-5 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
              </svg>
            </div>
          )}
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1DB954] opacity-40" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-[#1DB954]" />
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold truncate">{current.track}</p>
          <p className="text-xs text-muted truncate">
            {current.artist}
            {current.album && ` — ${current.album}`}
          </p>
        </div>

        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          {current.app && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
              <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z" />
              </svg>
              {current.app}
            </span>
          )}
          {(current.device || current.source) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
              <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25A2.25 2.25 0 015.25 3h13.5A2.25 2.25 0 0121 5.25z" />
              </svg>
              {current.device ?? sourceLabel(current.source!)}
            </span>
          )}
          {allSessions.length > 1 && (
            <span className="text-[10px] text-muted/60">
              +{allSessions.length - 1} more
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
