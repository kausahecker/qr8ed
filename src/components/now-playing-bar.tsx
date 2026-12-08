"use client";

import { useEffect, useState, useCallback } from "react";
import { Music, Play, Pause, SkipBack, SkipForward } from "lucide-react";
import EntityLink from "@/components/entity-link";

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
      mediaControl: (action: string) => Promise<{ ok: boolean }>;
      platform: string;
    };
  }
}

export default function NowPlayingSidebar() {
  const [playing, setPlaying] = useState<PlayingSession[]>([]);
  const [desktopSessions, setDesktopSessions] = useState<DesktopSession[]>([]);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const check = () => setIsDesktop(!!window.deviceConnector);
    check();
    const t = setTimeout(check, 500);
    return () => clearTimeout(t);
  }, []);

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

  const sendCommand = useCallback(async (action: string) => {
    if (window.deviceConnector?.mediaControl) {
      await window.deviceConnector.mediaControl(action);
    } else {
      await fetch("/api/media-control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
    }
    // Refresh activity after a short delay to pick up track changes
    setTimeout(fetchActivity, 1500);
  }, [fetchActivity]);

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
    <div className="border-t border-border/60 bg-gradient-to-t from-surface to-transparent px-3 py-3">
      {/* Track info */}
      <div className="flex items-center gap-2.5">
        <div className="relative shrink-0">
          {current.image ? (
            <img
              src={current.image}
              alt=""
              className="h-10 w-10 rounded-md object-cover shadow-md"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-accent/10">
              <Music className="h-4.5 w-4.5 text-accent" />
            </div>
          )}
          <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1DB954] opacity-40" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#1DB954]" />
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <EntityLink
            track={current.track}
            artist={current.artist}
            album={current.album}
            type="track"
            className="text-[12px] font-medium truncate leading-tight block hover:text-accent transition-colors"
          >
            {current.track}
          </EntityLink>
          <EntityLink
            artist={current.artist}
            type="artist"
            className="text-[10px] text-muted truncate leading-tight mt-0.5 block hover:text-accent transition-colors"
          >
            {current.artist}
          </EntityLink>
        </div>
      </div>

      {/* Media controls */}
      <div className="flex items-center justify-center gap-4 mt-2.5">
        <button
          onClick={() => sendCommand("prev")}
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          <SkipBack className="h-3.5 w-3.5" fill="currentColor" />
        </button>
        <button
          onClick={() => sendCommand("playpause")}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground text-background hover:scale-105 transition-transform"
        >
          <Play className="h-3.5 w-3.5 ml-0.5" fill="currentColor" />
        </button>
        <button
          onClick={() => sendCommand("next")}
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          <SkipForward className="h-3.5 w-3.5" fill="currentColor" />
        </button>
      </div>

      {/* Source label */}
      <p className="text-center text-[9px] text-muted/40 mt-1.5 font-mono">
        {current.app ?? current.device ?? ""}
        {!isDesktop && " · via desktop"}
      </p>
    </div>
  );
}
