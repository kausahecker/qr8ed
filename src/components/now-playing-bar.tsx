"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Music, Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1 } from "lucide-react";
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

type MediaStatus = {
  title: string;
  artist: string;
  album: string | null;
  albumArtist: string | null;
  thumbnail: string | null;
  playbackStatus: "playing" | "paused" | "stopped" | "closed" | "opened" | "changing" | "unknown";
  shuffle: boolean | null;
  repeatMode: number | null;
  timeline: { startTime: number; endTime: number; position: number; sampledAtMs?: number } | null;
  controls: Record<string, boolean> | null;
  app: string;
};

declare global {
  interface Window {
    deviceConnector?: {
      getScrobblerStatus: () => Promise<{ enabled: boolean; nowPlaying: string; sessions: DesktopSession[] }>;
      toggleScrobbler: () => Promise<boolean>;
      mediaControl: (action: string) => Promise<{ success: boolean }>;
      mediaStatus: () => Promise<MediaStatus | null>;
      mediaTimestamp: () => Promise<{ isAvailable: boolean; playbackStatus: string; timeline: { position: number; endTime: number } | null } | null>;
      mediaSeek: (pos: number) => Promise<{ success: boolean }>;
      platform: string;
    };
  }
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function NowPlayingSidebar() {
  const [playing, setPlaying] = useState<PlayingSession[]>([]);
  const [desktopSessions, setDesktopSessions] = useState<DesktopSession[]>([]);
  const [mediaStatus, setMediaStatus] = useState<MediaStatus | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const positionTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const check = () => setIsDesktop(!!window.deviceConnector);
    check();
    const t = setTimeout(check, 500);
    return () => clearTimeout(t);
  }, []);

  const fetchActivity = useCallback(() => {
    fetch("/api/scrobble/activity")
      .then((r) => r.json())
      .then((d) => setPlaying(d.playing ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchActivity();
    const interval = setInterval(fetchActivity, 10000);
    return () => clearInterval(interval);
  }, [fetchActivity]);

  // Desktop: poll SMTC status for rich media info
  useEffect(() => {
    if (!window.deviceConnector) return;
    const poll = () => {
      window.deviceConnector!.getScrobblerStatus().then((s) => setDesktopSessions(s.sessions ?? []));
      window.deviceConnector!.mediaStatus?.().then((s) => {
        if (!s) return;
        setMediaStatus(s);
        setIsPlaying(s.playbackStatus === "playing");
        if (s.timeline) {
          setPosition(s.timeline.position);
          setDuration(s.timeline.endTime);
        }
      });
    };
    poll();
    const interval = setInterval(poll, 3000);
    return () => clearInterval(interval);
  }, []);

  // Tick position forward when playing (desktop only)
  useEffect(() => {
    if (positionTimer.current) clearInterval(positionTimer.current);
    if (isPlaying && isDesktop && duration > 0) {
      positionTimer.current = setInterval(() => {
        setPosition((p) => Math.min(p + 1, duration));
      }, 1000);
    }
    return () => { if (positionTimer.current) clearInterval(positionTimer.current); };
  }, [isPlaying, isDesktop, duration]);

  const sendCommand = useCallback(async (action: string) => {
    if (window.deviceConnector?.mediaControl) {
      await window.deviceConnector.mediaControl(action);
      if (action === "playpause") setIsPlaying((p) => !p);
      setTimeout(() => {
        window.deviceConnector!.mediaStatus?.().then((s) => {
          if (!s) return;
          setMediaStatus(s);
          setIsPlaying(s.playbackStatus === "playing");
          if (s.timeline) {
            setPosition(s.timeline.position);
            setDuration(s.timeline.endTime);
          }
        });
      }, 300);
    } else {
      await fetch("/api/media-control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (action === "playpause") setIsPlaying((p) => !p);
    }
    setTimeout(fetchActivity, 1500);
  }, [fetchActivity]);

  const handleSeek = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const newPos = pct * duration;
    setPosition(newPos);
    if (window.deviceConnector?.mediaSeek) {
      window.deviceConnector.mediaSeek(newPos);
    }
  }, [duration]);

  // Merge desktop + server sessions
  const desktopKeys = new Set(desktopSessions.map((s) => `${s.track}|${s.artist}|${s.app}`));
  const serverOnly = playing.filter((s) => !desktopKeys.has(`${s.track}|${s.artist}|${s.app ?? ""}`));
  const serverByKey = new Map(playing.map((s) => [`${s.track}|${s.artist}`, s]));

  const allSessions = [
    ...desktopSessions.map((s) => {
      const server = serverByKey.get(`${s.track}|${s.artist}`);
      return {
        track: s.track, artist: s.artist, album: s.album,
        image: mediaStatus?.thumbnail ?? server?.image ?? null,
        app: s.app, device: "This device" as string | null, source: undefined as string | undefined,
      };
    }),
    ...serverOnly.map((s) => ({
      track: s.track, artist: s.artist, album: s.album, image: s.image,
      app: s.app, device: s.device, source: s.source,
    })),
  ];

  if (allSessions.length === 0) return null;

  const current = allSessions[0];
  const progress = duration > 0 ? position / duration : 0;
  const hasShuffle = mediaStatus?.shuffle != null;
  const hasRepeat = mediaStatus?.repeatMode != null;

  return (
    <div className="border-t border-border/60 bg-gradient-to-t from-surface to-transparent px-3 py-2.5">
      {/* Track info row */}
      <div className="flex items-center gap-2.5">
        <div className="relative shrink-0">
          {current.image ? (
            <img src={current.image} alt="" className="h-11 w-11 rounded-md object-cover shadow-md" />
          ) : (
            <div className="flex h-11 w-11 items-center justify-center rounded-md bg-accent/10">
              <Music className="h-4.5 w-4.5 text-accent" />
            </div>
          )}
          <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1DB954] opacity-40" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#1DB954]" />
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <EntityLink
            track={current.track} artist={current.artist} album={current.album} type="track"
            className="text-[12px] font-medium truncate leading-tight block hover:text-accent transition-colors"
          >
            {current.track}
          </EntityLink>
          <EntityLink
            artist={current.artist} type="artist"
            className="text-[10px] text-muted truncate leading-tight mt-0.5 block hover:text-accent transition-colors"
          >
            {current.artist}
          </EntityLink>
        </div>
      </div>

      {/* Progress bar */}
      {duration > 0 && (
        <div className="mt-2 group">
          <div
            className="relative h-1 w-full rounded-full bg-white/[0.08] cursor-pointer"
            onClick={handleSeek}
          >
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-foreground/70 group-hover:bg-accent transition-colors"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <div className="flex justify-between mt-0.5">
            <span className="text-[9px] font-mono text-muted/50">{formatTime(position)}</span>
            <span className="text-[9px] font-mono text-muted/50">{formatTime(duration)}</span>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center justify-center gap-3 mt-1">
        {hasShuffle && (
          <button className={`transition-colors ${mediaStatus?.shuffle ? "text-accent" : "text-muted/40 hover:text-muted"}`}>
            <Shuffle className="h-3 w-3" />
          </button>
        )}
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
          {isPlaying ? (
            <Pause className="h-3.5 w-3.5" fill="currentColor" />
          ) : (
            <Play className="h-3.5 w-3.5 ml-0.5" fill="currentColor" />
          )}
        </button>
        <button
          onClick={() => sendCommand("next")}
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          <SkipForward className="h-3.5 w-3.5" fill="currentColor" />
        </button>
        {hasRepeat && (
          <button className={`transition-colors ${mediaStatus?.repeatMode !== 0 ? "text-accent" : "text-muted/40 hover:text-muted"}`}>
            {mediaStatus?.repeatMode === 1 ? <Repeat1 className="h-3 w-3" /> : <Repeat className="h-3 w-3" />}
          </button>
        )}
      </div>

      {/* Source */}
      <p className="text-center text-[9px] text-muted/40 mt-1 font-mono">
        {current.app ?? current.device ?? ""}
        {!isDesktop && " · via desktop"}
      </p>
    </div>
  );
}
