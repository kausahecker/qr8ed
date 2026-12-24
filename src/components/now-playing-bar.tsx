"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Music, Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, Volume1, ListMusic, Shuffle, Repeat, Repeat1 } from "lucide-react";
import { useMediaSSE } from "@/lib/use-media-sse";
import { useYouTubePlayer } from "@/lib/youtube-player-context";
import QueuePanel from "@/components/queue-panel";
import Waveform from "@/components/waveform";

type PlayingSession = {
  track: string;
  artist: string;
  release: string | null;
  image: string | null;
  device: string | null;
  app: string | null;
  source: string;
  timestamp: string;
};

type DesktopSession = {
  track: string;
  artist: string;
  release: string | null;
  app: string;
};

type MediaStatus = {
  title: string;
  artist: string;
  release: string | null;
  releaseArtist: string | null;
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
      mediaVolume?: (level: number) => Promise<{ success: boolean }>;
      getVolume?: () => Promise<number | null>;
      getActiveAudioDevice?: () => Promise<{ name: string; isBluetooth: boolean; deviceType: string } | null>;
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
  const [isWindows, setIsWindows] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const lastGoodDuration = useRef(0);
  const [volume, setVolume] = useState(100);
  const [isMuted, setIsMuted] = useState(false);
  const [prevVolume, setPrevVolume] = useState(100);
  const positionTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [audioDevice, setAudioDevice] = useState<string | null>(null);
  const [seekDragging, setSeekDragging] = useState(false);
  const [volDragging, setVolDragging] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const seekRef = useRef<HTMLDivElement>(null);
  const seekRefMobile = useRef<HTMLDivElement>(null);
  const activeSeekRef = useRef<HTMLDivElement | null>(null);
  const volRef = useRef<HTMLDivElement>(null);
  const seekCooldownUntil = useRef(0);
  const [androidMedia, setAndroidMedia] = useState<{
    track: string; artist: string; release: string | null; image: string | null;
    playbackStatus: string; position: number; duration: number; app: string;
  } | null>(null);
  const [waveformData, setWaveformData] = useState<number[]>([]);

  // Shared SSE for real-time media state from desktop (must be before effects that use it)
  const sseState = useMediaSSE();
  const yt = useYouTubePlayer();
  const ytActive = yt.active && yt.track;

  useEffect(() => {
    const check = () => setIsWindows(!!window.deviceConnector);
    check();
    const t = setTimeout(check, 500);
    return () => clearTimeout(t);
  }, []);

  // Android: listen for local external media events (bypasses SSE round-trip)
  useEffect(() => {
    const onExtMedia = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (!d?.track) return;
      setAndroidMedia((prev) => {
        // On track change, reset position to avoid stale position from old track
        if (prev && (prev.track !== d.track || prev.artist !== d.artist)) {
          setPosition(0);
        }
        return d;
      });
      setIsPlaying(d.playbackStatus === "playing");
      const dur = d.duration > 0 ? d.duration : 0;
      if (dur > 0) {
        setDuration(dur);
        lastGoodDuration.current = dur;
      }
      if (!seekDragging && d.position != null && Date.now() > seekCooldownUntil.current) {
        const clampedPos = dur > 0 ? Math.min(d.position, dur) : d.position;
        setPosition(Math.max(0, clampedPos));
      }
    };
    window.addEventListener("qr8ed:external-media", onExtMedia);
    return () => window.removeEventListener("qr8ed:external-media", onExtMedia);
  }, [seekDragging]);

  const fetchActivity = useCallback(() => {
    if (androidMedia?.track) return;
    fetch("/api/scrobble/activity")
      .then((r) => r.json())
      .then((d) => setPlaying(d.playing ?? []))
      .catch(() => {});
  }, [androidMedia?.track]);

  useEffect(() => {
    fetchActivity();
    const interval = setInterval(fetchActivity, 10000);
    return () => clearInterval(interval);
  }, [fetchActivity]);

  // Desktop: poll SMTC status for rich media info + push to server for web sync
  useEffect(() => {
    if (!window.deviceConnector) return;
    const poll = async () => {
      const [sessions, status, vol, audioDev] = await Promise.all([
        window.deviceConnector!.getScrobblerStatus(),
        window.deviceConnector!.mediaStatus?.() ?? null,
        window.deviceConnector!.getVolume?.() ?? null,
        window.deviceConnector!.getActiveAudioDevice?.() ?? null,
      ]);
      const audioDevName = audioDev?.isBluetooth ? audioDev.name : null;
      setAudioDevice(audioDevName);
      if (status) {
        setMediaStatus(status);
        setDesktopSessions(sessions.sessions ?? []);
        const isTransient = status.playbackStatus === "changing" || status.playbackStatus === "opened" || status.playbackStatus === "unknown";
        if (!isTransient) setIsPlaying(status.playbackStatus === "playing");
        if (status.timeline) {
          if (status.timeline.endTime > 0) {
            setDuration(status.timeline.endTime);
            lastGoodDuration.current = status.timeline.endTime;
          }
          if (!seekDragging && Date.now() > seekCooldownUntil.current) setPosition(status.timeline.position);
        }
        fetch("/api/media-status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            track: status.title,
            artist: status.artist,
            release: status.release,
            image: status.thumbnail,
            playbackStatus: status.playbackStatus,
            position: status.timeline?.position ?? 0,
            duration: status.timeline?.endTime ?? 0,
            volume: vol != null ? Math.round(vol) : null,
            controls: status.controls,
            app: status.app,
            audioDevice: audioDevName,
          }),
        }).catch(() => {});
      } else {
        setDesktopSessions(sessions.sessions ?? []);
      }
      if (vol != null && !volDragging) {
        setVolume(Math.round(vol));
        setIsMuted(vol === 0);
      }
    };
    poll();
    const interval = setInterval(poll, 3000);
    return () => clearInterval(interval);
  }, [seekDragging, volDragging]);

  // Desktop: faster timeline polling via mediaTimestamp for smooth progress
  useEffect(() => {
    if (!window.deviceConnector?.mediaTimestamp) return;
    const tick = () => {
      window.deviceConnector!.mediaTimestamp!().then((ts) => {
        if (!ts?.isAvailable || !ts.timeline) return;
        if (ts.timeline.endTime > 0) {
          setDuration(ts.timeline.endTime);
          lastGoodDuration.current = ts.timeline.endTime;
        }
        if (!seekDragging) setPosition(ts.timeline.position);
        const isTransient = ts.playbackStatus === "changing" || ts.playbackStatus === "opened" || ts.playbackStatus === "unknown";
        if (!isTransient) setIsPlaying(ts.playbackStatus === "playing");
      });
    };
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [seekDragging]);

  // Web: apply SSE state to local UI state (only update what actually changed)
  const lastAppliedSse = useRef<{ ts: number; status: string }>({ ts: 0, status: "" });
  useEffect(() => {
    if (window.deviceConnector || !sseState) return;
    const prev = lastAppliedSse.current;
    const isNewPush = sseState.ts !== prev.ts;
    const statusChanged = sseState.playbackStatus !== prev.status;
    if (isNewPush || statusChanged) {
      lastAppliedSse.current = { ts: sseState.ts, status: sseState.playbackStatus };
      const isTransient = sseState.playbackStatus === "changing" || sseState.playbackStatus === "opened" || sseState.playbackStatus === "unknown";
      if (!isTransient) setIsPlaying(sseState.playbackStatus === "playing");
      if (!seekDragging) {
        const ssePos = sseState.position ?? 0;
        setPosition((cur) => Math.abs(cur - ssePos) > 3 ? ssePos : cur);
      }
      const sseDur = sseState.duration ?? 0;
      if (sseDur > 0) {
        setDuration(sseDur);
        lastGoodDuration.current = sseDur;
      }
      setAudioDevice(sseState.audioDevice ?? null);
      if (sseState.volume != null && !volDragging) {
        setVolume(Math.round(sseState.volume));
        setIsMuted(sseState.volume === 0);
      }
    }
  }, [sseState, seekDragging, volDragging]);

  // Tick position forward when playing (only when no native timestamp polling)
  const durationRef = useRef(duration);
  durationRef.current = duration > 0 ? duration : lastGoodDuration.current;
  useEffect(() => {
    if (positionTimer.current) clearInterval(positionTimer.current);
    const hasNativeTimestamp = !!window.deviceConnector?.mediaTimestamp;
    if (isPlaying && durationRef.current > 0 && !hasNativeTimestamp && !seekDragging) {
      positionTimer.current = setInterval(() => {
        setPosition((p) => {
          const maxDur = durationRef.current;
          if (maxDur <= 0) return p;
          return Math.min(p + 1, maxDur);
        });
      }, 1000);
    }
    return () => { if (positionTimer.current) clearInterval(positionTimer.current); };
  }, [isPlaying, duration, seekDragging]);

  const sendCommand = useCallback(async (action: string, value?: number) => {
    const nativeBridge = (window as any).QR8EDNative;
    if (window.deviceConnector?.mediaControl) {
      if (action === "volume" && window.deviceConnector.mediaVolume) {
        await window.deviceConnector.mediaVolume(value ?? 0);
      } else {
        await window.deviceConnector.mediaControl(action);
      }
      if (action === "playpause") setIsPlaying((p) => !p);
      setTimeout(() => {
        window.deviceConnector!.mediaStatus?.().then((s) => {
          if (!s) return;
          setMediaStatus(s);
          const isTransient = s.playbackStatus === "changing" || s.playbackStatus === "opened" || s.playbackStatus === "unknown";
          if (!isTransient) setIsPlaying(s.playbackStatus === "playing");
          if (s.timeline) {
            setPosition(s.timeline.position);
            if (s.timeline.endTime > 0) {
              setDuration(s.timeline.endTime);
              lastGoodDuration.current = s.timeline.endTime;
            }
          }
        });
      }, 300);
    } else if (nativeBridge?.externalMediaControl) {
      if (action === "volume" && nativeBridge.externalMediaVolume) {
        nativeBridge.externalMediaVolume(Math.round((value ?? 0) * 100));
      } else {
        nativeBridge.externalMediaControl(action);
      }
      if (action === "playpause") setIsPlaying((p) => !p);
    } else {
      await fetch("/api/media-control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, value }),
      });
      if (action === "playpause") setIsPlaying((p) => !p);
    }
    if (action !== "volume") setTimeout(fetchActivity, 1500);
  }, [fetchActivity]);

  const commitSeek = useCallback((pct: number) => {
    console.log("[qr8ed-seek] commitSeek:", { pct, ytActive: !!ytActive, ytDuration: yt.duration, duration });
    if (ytActive && yt.duration > 0) {
      console.log("[qr8ed-seek] calling yt.seek with:", pct * yt.duration);
      yt.seek(pct * yt.duration);
    } else {
      const newPos = pct * duration;
      setPosition(newPos);
      seekCooldownUntil.current = Date.now() + 3000;
      const nativeBridge = (window as any).QR8EDNative;
      if (window.deviceConnector?.mediaSeek) {
        window.deviceConnector.mediaSeek(newPos);
      } else if (nativeBridge?.externalMediaSeek) {
        nativeBridge.externalMediaSeek(Math.round(newPos * 1000));
      } else {
        fetch("/api/media-control", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "seek", value: newPos }),
        });
      }
    }
  }, [duration, ytActive, yt]);

  const getSeekDuration = useCallback(() => {
    if (ytActive && yt.duration > 0) return yt.duration;
    return duration > 0 ? duration : lastGoodDuration.current;
  }, [ytActive, yt.duration, duration]);

  const getSeekRect = useCallback(() => {
    return seekRefMobile.current?.getBoundingClientRect() ?? seekRef.current?.getBoundingClientRect() ?? null;
  }, []);

  const handleSeekDown = useCallback((e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    const dur = getSeekDuration();
    if (dur <= 0) return;
    e.preventDefault();
    e.stopPropagation();
    setSeekDragging(true);
    activeSeekRef.current = e.currentTarget as HTMLDivElement;
    const rect = e.currentTarget.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setPosition(pct * dur);
  }, [getSeekDuration]);

  useEffect(() => {
    if (!seekDragging) return;
    const getClientX = (e: MouseEvent | TouchEvent) => "touches" in e ? e.touches[0]?.clientX ?? 0 : e.clientX;
    const onMove = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      const rect = activeSeekRef.current?.getBoundingClientRect();
      const dur = getSeekDuration();
      if (!rect || dur <= 0) return;
      const pct = Math.max(0, Math.min(1, (getClientX(e) - rect.left) / rect.width));
      setPosition(pct * dur);
    };
    const onUp = (e: MouseEvent | TouchEvent) => {
      setSeekDragging(false);
      activeSeekRef.current = null;
      const rect = (seekRefMobile.current ?? seekRef.current)?.getBoundingClientRect();
      const dur = getSeekDuration();
      if (!rect || dur <= 0) return;
      const clientX = "changedTouches" in e ? e.changedTouches[0]?.clientX ?? 0 : e.clientX;
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      commitSeek(pct);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onUp);
    window.addEventListener("touchcancel", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onUp);
      window.removeEventListener("touchcancel", onUp);
    };
  }, [seekDragging, getSeekDuration, commitSeek]);

  const commitVolume = useCallback((pct: number) => {
    const newVol = Math.round(pct * 100);
    setVolume(newVol);
    setIsMuted(newVol === 0);
    sendCommand("volume", newVol);
  }, [sendCommand]);

  const handleVolDown = useCallback((e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    e.preventDefault();
    setVolDragging(true);
    const rect = volRef.current!.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setVolume(Math.round(pct * 100));
  }, []);

  useEffect(() => {
    if (!volDragging) return;
    const getClientX = (e: MouseEvent | TouchEvent) => "touches" in e ? e.touches[0]?.clientX ?? 0 : e.clientX;
    const onMove = (e: MouseEvent | TouchEvent) => {
      const rect = volRef.current?.getBoundingClientRect();
      if (!rect) return;
      const pct = Math.max(0, Math.min(1, (getClientX(e) - rect.left) / rect.width));
      setVolume(Math.round(pct * 100));
    };
    const onUp = (e: MouseEvent | TouchEvent) => {
      setVolDragging(false);
      const rect = volRef.current?.getBoundingClientRect();
      if (!rect) return;
      const clientX = "changedTouches" in e ? e.changedTouches[0]?.clientX ?? 0 : e.clientX;
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      commitVolume(pct);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onUp);
    };
  }, [volDragging, commitVolume]);

  const toggleMute = useCallback(() => {
    if (isMuted) {
      const restored = prevVolume > 0 ? prevVolume : 50;
      setVolume(restored);
      setIsMuted(false);
      sendCommand("volume", restored);
    } else {
      setPrevVolume(volume);
      setVolume(0);
      setIsMuted(true);
      sendCommand("volume", 0);
    }
  }, [isMuted, volume, prevVolume, sendCommand]);

  // Merge desktop + android-local + server + remote sessions
  const isAndroidLocal = !!androidMedia?.track;
  const remoteSrc = !isWindows && !isAndroidLocal ? sseState : null;
  const hasRemote = !!remoteSrc?.track;

  const desktopKeys = new Set(desktopSessions.map((s) => `${s.track}|${s.artist}|${s.app}`));
  const serverOnly = playing.filter((s) => !desktopKeys.has(`${s.track}|${s.artist}|${s.app ?? ""}`));
  const serverByKey = new Map(playing.map((s) => [`${s.track}|${s.artist}`, s]));

  const allSessions: { track: string; artist: string; release: string | null; image: string | null; app: string | null; device: string | null; source: string | undefined }[] = [];

  if (ytActive) {
    allSessions.push({
      track: yt.track!.name,
      artist: yt.track!.artistName,
      release: yt.track!.releaseName ?? null,
      image: yt.track!.image ?? null,
      app: "qr8ed",
      device: null,
      source: "youtube",
    });
  }

  if (isAndroidLocal) {
    const serverMatch = serverByKey.get(`${androidMedia!.track}|${androidMedia!.artist}`);
    allSessions.push({
      track: androidMedia!.track,
      artist: androidMedia!.artist,
      release: androidMedia!.release,
      image: androidMedia!.image ?? serverMatch?.image ?? null,
      app: androidMedia!.app,
      device: "This Phone",
      source: "android-scrobble",
    });
  }

  if (hasRemote) {
    const serverMatch = serverByKey.get(`${remoteSrc!.track}|${remoteSrc!.artist}`);
    allSessions.push({
      track: remoteSrc!.track!,
      artist: remoteSrc!.artist ?? "",
      release: remoteSrc!.release,
      image: remoteSrc!.image ?? serverMatch?.image ?? null,
      app: remoteSrc!.app ?? "Desktop",
      device: "Desktop",
      source: "remote",
    });
  }

  if (isWindows) {
    allSessions.push(...desktopSessions.map((s) => {
      const server = serverByKey.get(`${s.track}|${s.artist}`);
      return {
        track: s.track, artist: s.artist, release: s.release,
        image: mediaStatus?.thumbnail ?? server?.image ?? null,
        app: s.app, device: "This device" as string | null, source: undefined as string | undefined,
      };
    }));
  }

  // Add server-only sessions that aren't already covered by remote/desktop
  const coveredKeys = new Set(allSessions.map((s) => `${s.track}|${s.artist}`));
  for (const s of serverOnly) {
    if (!coveredKeys.has(`${s.track}|${s.artist}`)) {
      allSessions.push({
        track: s.track, artist: s.artist, release: s.release, image: s.image,
        app: s.app, device: s.device, source: s.source,
      });
    }
  }

  const stableImageRef = useRef<{ key: string; image: string | null }>({ key: "", image: null });

  const waveformTrackRef = useRef<string>("");
  const firstTrackKey = allSessions.length > 0 ? `${allSessions[0].track}|${allSessions[0].artist}` : "";
  useEffect(() => {
    if (!firstTrackKey || firstTrackKey === waveformTrackRef.current) return;
    waveformTrackRef.current = firstTrackKey;
    setWaveformData([]);
    const [trackName, artistName] = firstTrackKey.split("|");
    const params = new URLSearchParams({ track: trackName, artist: artistName, type: "track" });
    fetch(`/api/music/resolve?${params}`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => {
        if (!d?.slug) return;
        return fetch(`/api/music/track/${d.slug}/waveform`).then((r) => r.ok ? r.json() : null);
      })
      .then((d) => {
        if (d?.waveform?.length > 0) setWaveformData(d.waveform);
      })
      .catch(() => {});
  }, [firstTrackKey]);

  if (allSessions.length === 0) return null;

  const current = allSessions[0];

  const trackKey = `${current.track}|${current.artist}`;
  if (trackKey !== stableImageRef.current.key) {
    stableImageRef.current = { key: trackKey, image: current.image };
  } else if (current.image && !stableImageRef.current.image) {
    stableImageRef.current.image = current.image;
  }
  const stableImage = stableImageRef.current.image;

  const isYtCurrent = ytActive && current.source === "youtube";
  const effectivePosition = isYtCurrent ? yt.position : position;
  const effectiveDuration = isYtCurrent ? yt.duration : (duration > 0 ? duration : lastGoodDuration.current);
  const effectiveIsPlaying = isYtCurrent ? yt.playing : isPlaying;

  const stableDuration = effectiveDuration;
  const progress = stableDuration > 0 ? Math.max(0, Math.min(1, effectivePosition / stableDuration)) : 0;
  const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;

  const isAndroidApp = typeof navigator !== "undefined" && /qr8ed\/android/i.test(navigator.userAgent);
  const deviceLabel = isAndroidApp ? "This Phone" : "This PC";

  return (
    <div className="fixed bottom-[52px] left-0 right-0 z-40 sm:bottom-0 sm:left-[220px]">
      <QueuePanel open={showQueue} onClose={() => setShowQueue(false)} />

      <div className="bg-surface/95 backdrop-blur-2xl border-t border-white/[0.06] shadow-2xl px-3 sm:px-4 py-2 player-controls">
        {/* Desktop: 3-column Spotify layout */}
        <div className="hidden sm:flex items-center gap-3">
          <div
            className="flex items-center gap-3 min-w-0 w-[240px] shrink-0 cursor-pointer"
            onClick={() => setShowQueue(!showQueue)}
          >
            <div className="relative shrink-0">
              {stableImage ? (
                <img src={stableImage} alt="" className="h-12 w-12 rounded-lg object-cover shadow-md" />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-accent/10">
                  <Music className="h-5 w-5 text-accent" />
                </div>
              )}
              <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-40 ${isYtCurrent ? "bg-accent" : "bg-[#1DB954]"}`} />
                <span className={`relative inline-flex h-2 w-2 rounded-full ${isYtCurrent ? "bg-accent" : "bg-[#1DB954]"}`} />
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate leading-tight">{current.track}</p>
              <p className="text-xs text-muted truncate leading-tight mt-0.5">{current.artist}</p>
              <p className="text-[9px] text-muted-foreground/50 font-mono truncate mt-0.5">
                {current.app ?? current.device ?? ""}
                {audioDevice ? ` · ${audioDevice}` : isWindows ? ` · ${deviceLabel}` : isAndroidLocal ? ` · ${deviceLabel}` : ""}
                {!isWindows && !isAndroidLocal && sseState?.track ? " · via Windows" : ""}
              </p>
            </div>
          </div>
          <div className="flex-1 max-w-[600px] mx-auto">
            <div className="flex items-center justify-center gap-3 mb-1">
              {isYtCurrent && (
                <button onClick={() => yt.toggleShuffle()} className={`transition-colors ${yt.shuffle ? "text-accent" : "text-muted-foreground hover:text-foreground"}`}>
                  <Shuffle className="h-3.5 w-3.5" />
                </button>
              )}
              <button onClick={() => isYtCurrent ? yt.skipPrev() : sendCommand("prev")} className="text-muted-foreground hover:text-foreground active:text-foreground transition-colors press">
                <SkipBack className="h-4 w-4" fill="currentColor" />
              </button>
              <button
                onClick={() => isYtCurrent ? (effectiveIsPlaying ? yt.pause() : yt.resume()) : sendCommand("playpause")}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground text-background hover:scale-105 active:scale-95 transition-transform"
              >
                {effectiveIsPlaying ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="h-4 w-4 ml-0.5" fill="currentColor" />}
              </button>
              <button onClick={() => isYtCurrent ? yt.skipNext() : sendCommand("next")} className="text-muted-foreground hover:text-foreground active:text-foreground transition-colors press">
                <SkipForward className="h-4 w-4" fill="currentColor" />
              </button>
              {isYtCurrent && (
                <button onClick={() => yt.cycleRepeat()} className={`transition-colors ${yt.repeatMode !== "off" ? "text-accent" : "text-muted-foreground hover:text-foreground"}`}>
                  {yt.repeatMode === "one" ? <Repeat1 className="h-3.5 w-3.5" /> : <Repeat className="h-3.5 w-3.5" />}
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 group">
              <span className="text-[10px] font-mono text-muted-foreground/60 w-8 text-right">{stableDuration > 0 ? formatTime(effectivePosition) : ""}</span>
              {waveformData.length > 0 ? (
                <div className="flex-1">
                  <Waveform
                    waveform={waveformData}
                    progress={progress}
                    onSeek={commitSeek}
                    variant="compact"
                    isPlaying={effectiveIsPlaying}
                  />
                </div>
              ) : (
                <div
                  ref={seekRef}
                  role="slider"
                  aria-label="Seek"
                  className={`relative h-3 flex-1 flex items-center ${stableDuration > 0 ? "cursor-pointer" : "cursor-default"}`}
                  onMouseDown={stableDuration > 0 ? handleSeekDown : undefined}
                  onTouchStart={stableDuration > 0 ? handleSeekDown : undefined}
                >
                  <div className="relative h-1 w-full rounded-full bg-white/[0.08]">
                    <div className="absolute inset-y-0 left-0 rounded-full bg-foreground/70 group-hover:bg-accent group-active:bg-accent transition-colors" style={{ width: `${progress * 100}%` }} />
                  </div>
                  {stableDuration > 0 && (
                    <div className="absolute h-2.5 w-2.5 rounded-full bg-foreground shadow-md sm:opacity-0 sm:group-hover:opacity-100 transition-opacity -translate-x-1/2 pointer-events-none" style={{ left: `${progress * 100}%` }} />
                  )}
                </div>
              )}
              <span className="text-[10px] font-mono text-muted-foreground/60 w-8">{stableDuration > 0 ? formatTime(stableDuration) : ""}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 w-[200px] shrink-0 justify-end">
            <button onClick={toggleMute} className="text-muted-foreground hover:text-foreground transition-colors shrink-0">
              <VolumeIcon className="h-3.5 w-3.5" />
            </button>
            <div
              ref={volRef}
              role="slider"
              aria-label="Volume"
              className="relative h-3 w-24 flex items-center cursor-pointer group/vol"
              onMouseDown={handleVolDown}
              onTouchStart={handleVolDown}
            >
              <div className="relative h-1 w-full rounded-full bg-white/[0.08]">
                <div className="absolute inset-y-0 left-0 rounded-full bg-foreground/50 group-hover/vol:bg-accent transition-colors" style={{ width: `${volume}%` }} />
              </div>
              <div className="absolute h-2 w-2 rounded-full bg-foreground shadow-md opacity-0 group-hover/vol:opacity-100 transition-opacity -translate-x-1/2 pointer-events-none" style={{ left: `${volume}%` }} />
            </div>
            <button
              onClick={() => setShowQueue(!showQueue)}
              className={`flex items-center gap-1 text-xs font-medium transition-colors ml-2 ${showQueue ? "text-accent" : "text-muted-foreground hover:text-foreground"}`}
            >
              <ListMusic className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mobile: track info + controls + seek slider */}
        <div className="sm:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer" onClick={() => setShowQueue(!showQueue)}>
              <div className="relative shrink-0">
                {stableImage ? (
                  <img src={stableImage} alt="" className="h-10 w-10 rounded-lg object-cover shadow-md" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
                    <Music className="h-4 w-4 text-accent" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium truncate leading-tight">{current.track}</p>
                <p className="text-[11px] text-muted truncate leading-tight mt-0.5">{current.artist}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button onClick={() => isYtCurrent ? yt.skipPrev() : sendCommand("prev")} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground active:bg-white/10">
                <SkipBack className="h-4 w-4" fill="currentColor" />
              </button>
              <button
                onClick={() => isYtCurrent ? (effectiveIsPlaying ? yt.pause() : yt.resume()) : sendCommand("playpause")}
                className="flex h-9 w-9 items-center justify-center rounded-full active:bg-white/10"
              >
                {effectiveIsPlaying ? <Pause className="h-5 w-5 text-foreground" fill="currentColor" /> : <Play className="h-5 w-5 text-foreground ml-0.5" fill="currentColor" />}
              </button>
              <button onClick={() => isYtCurrent ? yt.skipNext() : sendCommand("next")} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground active:bg-white/10">
                <SkipForward className="h-4 w-4" fill="currentColor" />
              </button>
            </div>
          </div>
          {/* Seek slider with timestamps */}
          <div className="flex items-center gap-2 mt-1 group touch-none">
            <span className="text-[9px] font-mono text-muted-foreground/50 w-7 text-right">{stableDuration > 0 ? formatTime(effectivePosition) : ""}</span>
            <div
              ref={seekRefMobile}
              role="slider"
              aria-label="Seek"
              className={`relative h-10 flex-1 flex items-center ${stableDuration > 0 ? "cursor-pointer" : "cursor-default"}`}
              onMouseDown={stableDuration > 0 ? handleSeekDown : undefined}
              onTouchStart={stableDuration > 0 ? handleSeekDown : undefined}
            >
              <div className="relative h-1 w-full rounded-full bg-white/[0.12]">
                <div className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${progress * 100}%` }} />
              </div>
              {stableDuration > 0 && (
                <div className="absolute h-4 w-4 rounded-full bg-foreground shadow-md -translate-x-1/2 pointer-events-none" style={{ left: `${progress * 100}%` }} />
              )}
            </div>
            <span className="text-[9px] font-mono text-muted-foreground/50 w-7">{stableDuration > 0 ? formatTime(stableDuration) : ""}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
