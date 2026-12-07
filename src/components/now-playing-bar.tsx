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

export default function NowPlayingSidebar() {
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

  const serverByKey = new Map(
    playing.map((s) => [`${s.track}|${s.artist}`, s])
  );

  const allSessions = [
    ...desktopSessions.map((s) => {
      const server = serverByKey.get(`${s.track}|${s.artist}`);
      return {
        track: s.track,
        artist: s.artist,
        album: s.album,
        image: server?.image ?? null,
        app: s.app,
        device: "This device" as string | null,
        source: undefined as string | undefined,
      };
    }),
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
    <div className="border-t border-border px-3 py-3">
      <div className="flex items-center gap-2.5">
        <div className="relative shrink-0">
          {current.image ? (
            <img
              src={current.image}
              alt=""
              className="h-8 w-8 rounded object-cover"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded bg-accent/10">
              <svg className="h-4 w-4 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
              </svg>
            </div>
          )}
          <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1DB954] opacity-40" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#1DB954]" />
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium truncate leading-tight">{current.track}</p>
          <p className="text-[10px] text-muted truncate leading-tight">
            {current.artist}
          </p>
        </div>
      </div>
    </div>
  );
}
