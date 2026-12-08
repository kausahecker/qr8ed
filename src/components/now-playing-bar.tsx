"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Music, Play, Pause } from "lucide-react";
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
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackKeyRef = useRef("");
  const progressRef = useRef<HTMLDivElement>(null);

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

  const current = allSessions.length > 0 ? allSessions[0] : null;

  // Resolve preview URL when track changes
  useEffect(() => {
    if (!current) {
      trackKeyRef.current = "";
      setPreviewUrl(null);
      return;
    }
    const key = `${current.track}|${current.artist}`;
    if (key === trackKeyRef.current) return;
    trackKeyRef.current = key;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPreviewUrl(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);

    const params = new URLSearchParams({ track: current.track, artist: current.artist, type: "track" });
    fetch(`/api/music/resolve?${params}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.slug || trackKeyRef.current !== key) return;
        return fetch(`/api/music/track/${d.slug}`).then((r) => r.json());
      })
      .then((d) => {
        if (d?.track?.previewUrl && trackKeyRef.current === key) {
          setPreviewUrl(d.track.previewUrl);
        }
      })
      .catch(() => {});
  }, [current?.track, current?.artist]);

  // Audio element management
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const updateMediaSession = useCallback((playing: boolean) => {
    if (!("mediaSession" in navigator) || !current) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.track,
      artist: current.artist,
      album: current.album ?? undefined,
      artwork: current.image ? [
        { src: current.image, sizes: "300x300", type: "image/jpeg" },
      ] : [],
    });
    navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    navigator.mediaSession.setActionHandler("play", () => {
      if (audioRef.current) { audioRef.current.play(); setIsPlaying(true); updateMediaSession(true); }
    });
    navigator.mediaSession.setActionHandler("pause", () => {
      if (audioRef.current) { audioRef.current.pause(); setIsPlaying(false); updateMediaSession(false); }
    });
    navigator.mediaSession.setActionHandler("seekto", (details) => {
      if (audioRef.current && details.seekTime != null) {
        audioRef.current.currentTime = details.seekTime;
        setCurrentTime(details.seekTime);
      }
    });
  }, [current?.track, current?.artist, current?.album, current?.image]);

  const togglePlay = () => {
    if (!previewUrl) return;

    if (audioRef.current && isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
      updateMediaSession(false);
      return;
    }

    if (audioRef.current && !isPlaying) {
      audioRef.current.play();
      setIsPlaying(true);
      updateMediaSession(true);
      return;
    }

    const audio = new Audio(previewUrl);
    audioRef.current = audio;

    audio.addEventListener("loadedmetadata", () => {
      setDuration(audio.duration);
    });
    audio.addEventListener("timeupdate", () => {
      setCurrentTime(audio.currentTime);
      if ("mediaSession" in navigator && audio.duration) {
        navigator.mediaSession.setPositionState({
          duration: audio.duration,
          playbackRate: 1,
          position: audio.currentTime,
        });
      }
    });
    audio.addEventListener("ended", () => {
      setIsPlaying(false);
      setCurrentTime(0);
      updateMediaSession(false);
    });

    audio.play();
    setIsPlaying(true);
    updateMediaSession(true);
  };

  const seekTo = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audioRef.current.currentTime = pct * duration;
    setCurrentTime(pct * duration);
  };

  if (!current) return null;

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="border-t border-border/60 bg-gradient-to-t from-surface to-transparent px-3 py-3">
      {/* Track info row */}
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

      {/* Controls + progress */}
      {previewUrl && (
        <div className="mt-2.5">
          {/* Play/pause button */}
          <div className="flex items-center justify-center gap-3 mb-1.5">
            <button
              onClick={togglePlay}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground text-background hover:scale-105 transition-transform"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" fill="currentColor" />
              ) : (
                <Play className="h-3.5 w-3.5 ml-0.5" fill="currentColor" />
              )}
            </button>
          </div>

          {/* Progress bar */}
          <div
            ref={progressRef}
            onClick={seekTo}
            className="group relative h-1 w-full rounded-full bg-border/40 cursor-pointer"
          >
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-accent transition-[width] duration-100"
              style={{ width: `${progress}%` }}
            />
            <div
              className="absolute top-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full bg-foreground opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
              style={{ left: `calc(${progress}% - 5px)` }}
            />
          </div>

          {/* Time */}
          <div className="flex justify-between mt-1 text-[9px] text-muted font-mono">
            <span>{formatTime(currentTime)}</span>
            <span className="text-muted/50">preview</span>
            <span>{duration > 0 ? formatTime(duration) : "--:--"}</span>
          </div>
        </div>
      )}
    </div>
  );
}
