"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    YT: typeof YT;
    onYouTubeIframeAPIReady?: () => void;
  }
  namespace YT {
    class Player {
      constructor(el: HTMLElement | string, opts: PlayerOptions);
      destroy(): void;
      getCurrentTime(): number;
      getDuration(): number;
      pauseVideo(): void;
      playVideo(): void;
      seekTo(seconds: number, allowSeekAhead?: boolean): void;
      getPlayerState(): number;
    }
    interface PlayerOptions {
      videoId?: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (e: { target: Player }) => void;
        onStateChange?: (e: OnStateChangeEvent) => void;
        onError?: (e: { data: number; target: Player }) => void;
      };
    }
    interface OnStateChangeEvent { data: number; target: Player; }
    const PlayerState: { UNSTARTED: -1; ENDED: 0; PLAYING: 1; PAUSED: 2; BUFFERING: 3; CUED: 5 };
  }
}

export type TrackInfo = {
  name: string;
  artistName: string;
  releaseName: string | null;
  image: string | null;
  slug: string;
};

export type QueueItem = { videoId: string; track: TrackInfo };

type YouTubePlayerState = {
  videoId: string | null;
  track: TrackInfo | null;
  playing: boolean;
  position: number;
  duration: number;
  active: boolean;
  queue: QueueItem[];
  queueIndex: number;
  shuffle: boolean;
  repeatMode: "off" | "all" | "one";
};

type YouTubePlayerActions = {
  play: (videoId: string, track: TrackInfo) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  seek: (seconds: number) => void;
  changeVideo: (videoId: string, track: TrackInfo) => void;
  playQueue: (items: QueueItem[], startIndex?: number) => void;
  skipNext: () => void;
  skipPrev: () => void;
  addToQueue: (item: QueueItem) => void;
  addToQueueNext: (item: QueueItem) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  moveInQueue: (from: number, to: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
};

const YouTubePlayerContext = createContext<(YouTubePlayerState & YouTubePlayerActions) | null>(null);

export function useYouTubePlayer() {
  const ctx = useContext(YouTubePlayerContext);
  if (!ctx) throw new Error("useYouTubePlayer must be used within YouTubePlayerProvider");
  return ctx;
}

function loadYTApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  return new Promise((resolve) => {
    if (document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const check = setInterval(() => { if (window.YT?.Player) { clearInterval(check); resolve(); } }, 100);
      return;
    }
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(); };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  });
}

const isAndroidApp = typeof navigator !== "undefined" && /qr8ed\/android/i.test(navigator.userAgent);
const isElectron = typeof navigator !== "undefined" && /electron/i.test(navigator.userAgent);

let _cachedHostname: string | null = null;
if (typeof window !== "undefined" && isElectron) {
  const dc = (window as any).deviceConnector;
  if (dc?.getHostname) dc.getHostname().then((h: string) => { _cachedHostname = h; }).catch(() => {});
}

function notifyNativePlaying(playing: boolean) {
  try {
    if (typeof window !== "undefined" && (window as any).QR8EDNative?.setPlaying) {
      (window as any).QR8EDNative.setPlaying(playing);
    }
  } catch {}
}

function notifyNativeMetadata(track: TrackInfo, position: number, duration: number, playing: boolean) {
  try {
    const bridge = (window as any).QR8EDNative;
    if (bridge?.updateMetadata) {
      bridge.updateMetadata(
        track.name,
        track.artistName,
        track.releaseName ?? "",
        track.image ?? "",
        Math.round(position * 1000),
        Math.round(duration * 1000),
        playing
      );
    }
  } catch {}
}

function notifyNativePosition(position: number, duration: number, playing: boolean) {
  try {
    const bridge = (window as any).QR8EDNative;
    if (bridge?.updatePosition) {
      bridge.updatePosition(
        Math.round(position * 1000),
        Math.round(duration * 1000),
        playing
      );
    }
  } catch {}
}

function notifyNativeStop() {
  try {
    const bridge = (window as any).QR8EDNative;
    if (bridge?.stopPlayback) {
      bridge.stopPlayback();
    }
  } catch {}
}

// Tiny silent WAV — keeps MediaSession alive on web browsers
const SILENT_WAV = "data:audio/wav;base64,UklGRiUAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQEAAACA";

function createSilentAudio(): HTMLAudioElement {
  const audio = new Audio(SILENT_WAV);
  audio.loop = true;
  audio.volume = 0.01;
  return audio;
}

export function YouTubePlayerProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<YouTubePlayerState>({
    videoId: null,
    track: null,
    playing: false,
    position: 0,
    duration: 0,
    active: false,
    queue: [],
    queueIndex: -1,
    shuffle: false,
    repeatMode: "off",
  });

  const playerRef = useRef<YT.Player | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pushRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const seekCooldownUntil = useRef(0);
  const scrobbledRef = useRef(false);
  const pendingVideoRef = useRef<{ videoId: string; track: TrackInfo } | null>(null);
  const silentAudioRef = useRef<HTMLAudioElement | null>(null);
  const queueRef = useRef<QueueItem[]>([]);
  const queueIndexRef = useRef(-1);
  const shuffleRef = useRef(false);
  const repeatModeRef = useRef<"off" | "all" | "one">("off");
  const playHistoryRef = useRef<number[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;

  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function persistQueue() {
    try {
      const q = queueRef.current;
      const idx = queueIndexRef.current;
      const data = {
        queue: q,
        queueIndex: idx,
        shuffle: shuffleRef.current,
        repeatMode: repeatModeRef.current,
        track: idx >= 0 && idx < q.length ? q[idx].track : null,
      };
      sessionStorage.setItem("yt-queue", JSON.stringify(data));
    } catch {}
    persistToServer();
  }

  function persistToServer() {
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      const q = queueRef.current;
      const idx = queueIndexRef.current;
      const pos = playerRef.current?.getCurrentTime?.() ?? stateRef.current.position;
      const dur = playerRef.current?.getDuration?.() ?? stateRef.current.duration;
      const cur = idx >= 0 && idx < q.length ? q[idx] : null;
      fetch("/api/playback-state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId: cur?.videoId ?? stateRef.current.videoId,
          track: cur?.track ?? stateRef.current.track,
          queue: q.slice(0, 200),
          queueIndex: idx,
          position: pos,
          duration: dur,
          shuffle: shuffleRef.current,
          repeat: repeatModeRef.current,
          volume: 100,
        }),
      }).catch(() => {});
    }, 2000);
  }

  // Restore state: try server first, fall back to sessionStorage
  const restoredRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;

    const restoreFrom = (data: any) => {
      if (!data?.queue?.length && !data?.track) return false;
      const q = data.queue ?? [];
      const idx = data.queueIndex ?? -1;
      queueRef.current = q;
      queueIndexRef.current = idx;
      shuffleRef.current = data.shuffle ?? false;
      repeatModeRef.current = data.repeat ?? data.repeatMode ?? "off";
      const restoredTrack = data.track ?? (idx >= 0 && idx < q.length ? q[idx].track : null);
      const restoredVideoId = data.videoId ?? (idx >= 0 && idx < q.length ? q[idx].videoId : null);
      setState(prev => ({
        ...prev,
        queue: q,
        queueIndex: idx,
        shuffle: data.shuffle ?? false,
        repeatMode: data.repeat ?? data.repeatMode ?? "off",
        track: restoredTrack,
        videoId: restoredVideoId,
        active: !!restoredTrack,
        playing: false,
        position: data.position ?? 0,
        duration: data.duration ?? 0,
      }));
      return true;
    };

    fetch("/api/playback-state")
      .then(r => r.ok ? r.json() : null)
      .then(res => {
        if (res?.state && restoreFrom(res.state)) return;
        try {
          const saved = sessionStorage.getItem("yt-queue");
          if (saved) restoreFrom(JSON.parse(saved));
        } catch {}
      })
      .catch(() => {
        try {
          const saved = sessionStorage.getItem("yt-queue");
          if (saved) restoreFrom(JSON.parse(saved));
        } catch {}
      });
  }, []);

  // Persist state on page unload so position is saved even if the tab is closed
  useEffect(() => {
    const onUnload = () => {
      const q = queueRef.current;
      const idx = queueIndexRef.current;
      if (q.length === 0 && !stateRef.current.track) return;
      const pos = playerRef.current?.getCurrentTime?.() ?? stateRef.current.position;
      const dur = playerRef.current?.getDuration?.() ?? stateRef.current.duration;
      const cur = idx >= 0 && idx < q.length ? q[idx] : null;
      const payload = JSON.stringify({
        videoId: cur?.videoId ?? stateRef.current.videoId,
        track: cur?.track ?? stateRef.current.track,
        queue: q.slice(0, 200),
        queueIndex: idx,
        position: pos,
        duration: dur,
        shuffle: shuffleRef.current,
        repeat: repeatModeRef.current,
        volume: 100,
      });
      navigator.sendBeacon?.("/api/playback-state", new Blob([payload], { type: "application/json" }));
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, []);

  const pushMediaStatus = useCallback((playbackStatus: "playing" | "paused" | "stopped", pos: number, dur: number) => {
    const t = stateRef.current.track;
    if (!t) return;
    fetch("/api/media-status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        track: t.name,
        artist: t.artistName,
        release: t.releaseName,
        image: t.image,
        playbackStatus,
        position: pos,
        duration: dur,
        volume: null,
        controls: null,
        app: "qr8ed",
        audioDevice: null,
      }),
    }).catch(() => {});
  }, []);

  const startSilentAudio = useCallback(() => {
    if (!silentAudioRef.current) {
      silentAudioRef.current = createSilentAudio();
    }
    silentAudioRef.current.play().catch(() => {});
  }, []);

  const stopSilentAudio = useCallback(() => {
    if (silentAudioRef.current) {
      silentAudioRef.current.pause();
    }
  }, []);

  const updateMediaSession = useCallback((playing: boolean) => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const t = stateRef.current.track;
    if (!t) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: t.name,
        artist: t.artistName,
        album: t.releaseName ?? undefined,
        artwork: t.image ? [{ src: t.image, sizes: "512x512", type: "image/jpeg" }] : [],
      });
      navigator.mediaSession.playbackState = playing ? "playing" : "paused";
      const p = playerRef.current;
      if (p?.getCurrentTime && p?.getDuration) {
        const pos = p.getCurrentTime();
        const dur = p.getDuration();
        if (dur > 0 && "setPositionState" in navigator.mediaSession) {
          navigator.mediaSession.setPositionState({
            duration: dur,
            playbackRate: 1,
            position: Math.min(pos, dur),
          });
        }
      }
    } catch {}
  }, []);

  const startPolling = useCallback(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    if (pushRef.current) clearInterval(pushRef.current);
    // Fast position polling (500ms) for smooth lyrics sync
    pollRef.current = setInterval(() => {
      const p = playerRef.current;
      if (!p?.getCurrentTime || !p?.getDuration) return;
      if (Date.now() < seekCooldownUntil.current) return;
      const pos = p.getCurrentTime();
      const dur = p.getDuration();
      setState((s) => ({ ...s, position: pos, duration: dur > 0 ? dur : s.duration }));
    }, 500);
    // Slower media status push + scrobble check + MediaSession position update (2s)
    let pushTick = 0;
    pushRef.current = setInterval(() => {
      const p = playerRef.current;
      if (!p?.getCurrentTime || !p?.getDuration) return;
      const pos = p.getCurrentTime();
      const dur = p.getDuration();
      pushMediaStatus("playing", pos, dur);

      // Persist to server every ~10s (every 5th tick)
      pushTick++;
      if (pushTick % 5 === 0) persistToServer();

      // Update native Android position
      if (isAndroidApp) {
        notifyNativePosition(pos, dur, true);
      }

      // Keep MediaSession position in sync
      if (typeof navigator !== "undefined" && "mediaSession" in navigator && dur > 0) {
        try {
          if ("setPositionState" in navigator.mediaSession) {
            navigator.mediaSession.setPositionState({
              duration: dur,
              playbackRate: 1,
              position: Math.min(pos, dur),
            });
          }
        } catch {}
      }

      if (!scrobbledRef.current && dur > 0 && pos > Math.min(dur * 0.5, 30) && stateRef.current.track) {
        scrobbledRef.current = true;
        const t = stateRef.current.track!;
        fetch("/api/scrobble", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            track: t.name,
            artist: t.artistName,
            release: t.releaseName,
            image: t.image,
            duration: Math.round(dur * 1000),
            source: isAndroidApp ? "android-play" : isElectron ? "windows-play" : "web-play",
            clientId: isAndroidApp ? "android" : isElectron ? "windows" : "web",
            ...(isElectron && _cachedHostname ? { device: _cachedHostname } : {}),
          }),
        }).then(async (r) => {
          if (r.ok) {
            window.dispatchEvent(new Event("qr8ed:scrobbled"));
          } else {
            const txt = await r.text().catch(() => "");
            console.error("[qr8ed] scrobble failed:", r.status, txt);
          }
        }).catch((e) => console.error("[qr8ed] scrobble network error:", e));
      }
    }, 2000);
  }, [pushMediaStatus]);

  const stopPolling = useCallback(() => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
    if (pushRef.current) { clearInterval(pushRef.current); pushRef.current = null; }
  }, []);

  const retryCountRef = useRef(0);
  const maxRetries = 2;

  const killCaptions = useCallback((p: YT.Player) => {
    try { (p as any).unloadModule('captions'); } catch {}
    try { (p as any).unloadModule('cc'); } catch {}
    try { (p as any).setOption('captions', 'track', {}); } catch {}
    try { (p as any).setOption('cc', 'track', {}); } catch {}
    try {
      const tracks = (p as any).getOption?.('captions', 'tracklist');
      if (Array.isArray(tracks) && tracks.length > 0) {
        (p as any).setOption('captions', 'track', {});
        (p as any).unloadModule('captions');
      }
    } catch {}
  }, []);

  const createPlayer = useCallback((videoId: string, track: TrackInfo) => {
    if (!containerRef.current) return;

    // Destroy existing player
    try { playerRef.current?.destroy(); } catch {}
    playerRef.current = null;
    stopPolling();

    // Create a fresh div for the player
    const wrapper = containerRef.current;
    wrapper.innerHTML = "";
    const div = document.createElement("div");
    wrapper.appendChild(div);

    scrobbledRef.current = false;
    setState((prev) => ({
      ...prev,
      videoId,
      track,
      playing: false,
      position: 0,
      duration: 0,
      active: true,
    }));

    let playerErrored = false;
    let readyTimeout: ReturnType<typeof setTimeout> | null = null;

    loadYTApi().then(() => {
      if (!containerRef.current) return;

      // Timeout: if onReady doesn't fire within 10s, retry
      readyTimeout = setTimeout(() => {
        if (!playerRef.current && !playerErrored) {
          playerErrored = true;
          if (retryCountRef.current < maxRetries) {
            retryCountRef.current++;
            createPlayer(videoId, track);
          } else {
            retryCountRef.current = 0;
            notifyNativePlaying(false);
            setState((prev) => ({ ...prev, playing: false, active: false }));
          }
        }
      }, 10000);

      const player = new window.YT.Player(div, {
        videoId,
        height: "200",
        width: "200",
        playerVars: { autoplay: 1, controls: 0, rel: 0, modestbranding: 1, playsinline: 1, cc_load_policy: 0, cc_lang_pref: "none", iv_load_policy: 3, disablekb: 1 },
        events: {
          onError: (e: { data: number }) => {
            playerErrored = true;
            if (readyTimeout) clearTimeout(readyTimeout);
            // Error codes: 2=invalid param, 5=HTML5 error, 100=not found, 101/150=not embeddable
            if (retryCountRef.current < maxRetries && (e.data === 5 || e.data === 2)) {
              retryCountRef.current++;
              setTimeout(() => createPlayer(videoId, track), 1000);
            } else {
              retryCountRef.current = 0;
              notifyNativePlaying(false);
              // Skip to next in queue if available
              const curIdx = queueIndexRef.current;
              const q = queueRef.current;
              const nextIdx = curIdx + 1;
              if (q.length > 0 && nextIdx < q.length) {
                queueIndexRef.current = nextIdx;
                setState((prev) => ({ ...prev, playing: false, queueIndex: nextIdx }));
                createPlayer(q[nextIdx].videoId, q[nextIdx].track);
              } else {
                setState((prev) => ({ ...prev, playing: false, active: false }));
              }
            }
          },
          onStateChange: (e: YT.OnStateChangeEvent) => {
            const s = e.data;
            const stateNames: Record<number, string> = { [-1]: "UNSTARTED", 0: "ENDED", 1: "PLAYING", 2: "PAUSED", 3: "BUFFERING", 5: "CUED" };
            console.log("[qr8ed-seek] onStateChange:", stateNames[s] ?? s, "pos:", player.getCurrentTime?.(), "dur:", player.getDuration?.());
            if (s === 1) { // PLAYING
              retryCountRef.current = 0;
              const dur = player.getDuration?.() ?? 0;
              const pos = player.getCurrentTime?.() ?? 0;
              setState((prev) => ({ ...prev, playing: true, duration: dur > 0 ? dur : prev.duration }));
              notifyNativePlaying(true);
              if (isAndroidApp && stateRef.current.track) {
                notifyNativeMetadata(stateRef.current.track, pos, dur, true);
              }
              startSilentAudio();
              updateMediaSession(true);
              startPolling();
              // Scrobble immediately on play start (duplicate check on server prevents double-counting)
              if (!scrobbledRef.current && stateRef.current.track) {
                scrobbledRef.current = true;
                const t = stateRef.current.track;
                fetch("/api/scrobble", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    track: t.name,
                    artist: t.artistName,
                    release: t.releaseName,
                    image: t.image,
                    duration: dur > 0 ? Math.round(dur * 1000) : undefined,
                    source: isAndroidApp ? "android-play" : isElectron ? "windows-play" : "web-play",
                    clientId: isAndroidApp ? "android" : isElectron ? "windows" : "web",
                  }),
                }).then(async (r) => {
                  if (r.ok) window.dispatchEvent(new Event("qr8ed:scrobbled"));
                  else console.error("[qr8ed] scrobble failed:", r.status, await r.text().catch(() => ""));
                }).catch((e) => console.error("[qr8ed] scrobble error:", e));
              }
            } else if (s === 2) { // PAUSED
              setState((prev) => ({ ...prev, playing: false }));
              notifyNativePlaying(false);
              if (isAndroidApp) {
                const pos = player.getCurrentTime?.() ?? 0;
                const dur = player.getDuration?.() ?? 0;
                notifyNativePosition(pos, dur, false);
              }
              stopSilentAudio();
              updateMediaSession(false);
              stopPolling();
              const pos = player.getCurrentTime?.() ?? 0;
              const dur = player.getDuration?.() ?? 0;
              pushMediaStatus("paused", pos, dur);
              persistToServer();
            } else if (s === 0) { // ENDED
              stopPolling();
              notifyNativePlaying(false);
              notifyNativeStop();
              stopSilentAudio();
              pushMediaStatus("stopped", 0, 0);
              const curIdx = queueIndexRef.current;
              const q = queueRef.current;

              if (repeatModeRef.current === "one" && q.length > 0 && curIdx >= 0) {
                const cur = q[curIdx];
                createPlayer(cur.videoId, cur.track);
              } else if (shuffleRef.current && q.length > 1) {
                if (curIdx >= 0) playHistoryRef.current.push(curIdx);
                const candidates = Array.from({ length: q.length }, (_, i) => i).filter((i) => i !== curIdx);
                const nextIdx = candidates[Math.floor(Math.random() * candidates.length)];
                queueIndexRef.current = nextIdx;
                setState((prev) => ({ ...prev, playing: false, queueIndex: nextIdx }));
                createPlayer(q[nextIdx].videoId, q[nextIdx].track);
                persistQueue();
              } else {
                const nextIdx = curIdx + 1;
                if (q.length > 0 && nextIdx < q.length) {
                  queueIndexRef.current = nextIdx;
                  setState((prev) => ({ ...prev, playing: false, queueIndex: nextIdx }));
                  createPlayer(q[nextIdx].videoId, q[nextIdx].track);
                  persistQueue();
                } else if (repeatModeRef.current === "all" && q.length > 0) {
                  queueIndexRef.current = 0;
                  setState((prev) => ({ ...prev, playing: false, queueIndex: 0 }));
                  createPlayer(q[0].videoId, q[0].track);
                  persistQueue();
                } else {
                  queueRef.current = [];
                  queueIndexRef.current = -1;
                  setState((prev) => ({ ...prev, playing: false, active: false, queue: [], queueIndex: -1 }));
                  try { sessionStorage.removeItem("yt-queue"); } catch {}
                }
              }
            }
          },
          onReady: () => {
            if (readyTimeout) clearTimeout(readyTimeout);
            playerRef.current = player;
            killCaptions(player);
            setTimeout(() => killCaptions(player), 500);
            setTimeout(() => killCaptions(player), 1500);
            const dur = player.getDuration?.() ?? 0;
            if (dur > 0) setState((prev) => ({ ...prev, duration: dur }));
          },
        },
      });
    });
  }, [startPolling, stopPolling, pushMediaStatus, updateMediaSession, startSilentAudio, stopSilentAudio]);

  const play = useCallback((videoId: string, track: TrackInfo) => {
    if (stateRef.current.videoId === videoId && playerRef.current) {
      try { playerRef.current.playVideo(); } catch {}
      return;
    }
    queueRef.current = [];
    queueIndexRef.current = -1;
    setState((prev) => ({ ...prev, queue: [], queueIndex: -1 }));
    pendingVideoRef.current = { videoId, track };
    createPlayer(videoId, track);
  }, [createPlayer]);

  const changeVideo = useCallback((videoId: string, track: TrackInfo) => {
    createPlayer(videoId, track);
  }, [createPlayer]);

  const pause = useCallback(() => {
    try { playerRef.current?.pauseVideo(); } catch {}
  }, []);

  const resume = useCallback(() => {
    if (playerRef.current) {
      try { playerRef.current.playVideo(); } catch {}
    } else if (stateRef.current.videoId && stateRef.current.track) {
      createPlayer(stateRef.current.videoId, stateRef.current.track);
    }
  }, [createPlayer]);

  const seek = useCallback((seconds: number) => {
    const p = playerRef.current;
    if (!p) return;
    const dur = p.getDuration?.() ?? 0;
    console.log("[qr8ed-seek] seek called:", { seconds, dur, hasPlayer: !!p, playerState: p.getPlayerState?.() });
    if (dur <= 0 || seconds < 0 || seconds > dur) {
      console.log("[qr8ed-seek] seek REJECTED — invalid range");
      return;
    }
    seekCooldownUntil.current = Date.now() + 3000;
    p.seekTo(seconds, true);
    setState((prev) => ({ ...prev, position: seconds }));
    console.log("[qr8ed-seek] seekTo dispatched, cooldown set");
    persistToServer();
  }, []);

  const stop = useCallback(() => {
    stopPolling();
    try { playerRef.current?.destroy(); } catch {}
    playerRef.current = null;
    if (containerRef.current) containerRef.current.innerHTML = "";
    notifyNativePlaying(false);
    notifyNativeStop();
    stopSilentAudio();
    pushMediaStatus("stopped", 0, 0);
    queueRef.current = [];
    queueIndexRef.current = -1;
    setState((prev) => ({
      ...prev,
      videoId: null,
      track: null,
      playing: false,
      position: 0,
      duration: 0,
      active: false,
      queue: [],
      queueIndex: -1,
    }));
    try { sessionStorage.removeItem("yt-queue"); } catch {}
    fetch("/api/playback-state", { method: "DELETE" }).catch(() => {});
  }, [stopPolling, stopSilentAudio, pushMediaStatus]);

  const playQueue = useCallback((items: QueueItem[], startIndex = 0) => {
    if (items.length === 0) return;
    playHistoryRef.current = [];
    queueRef.current = items;
    queueIndexRef.current = startIndex;
    setState((prev) => ({ ...prev, queue: items, queueIndex: startIndex }));
    const first = items[startIndex];
    pendingVideoRef.current = { videoId: first.videoId, track: first.track };
    createPlayer(first.videoId, first.track);
    persistQueue();
  }, [createPlayer]);

  const skipNext = useCallback(() => {
    const q = queueRef.current;
    if (q.length === 0) return;
    const curIdx = queueIndexRef.current;
    let nextIdx: number;
    if (shuffleRef.current && q.length > 1) {
      if (curIdx >= 0) playHistoryRef.current.push(curIdx);
      const candidates = Array.from({ length: q.length }, (_, i) => i).filter((i) => i !== curIdx);
      nextIdx = candidates[Math.floor(Math.random() * candidates.length)];
    } else {
      nextIdx = queueIndexRef.current + 1;
      if (nextIdx >= q.length) {
        if (repeatModeRef.current === "all") nextIdx = 0;
        else return;
      }
    }
    queueIndexRef.current = nextIdx;
    setState((prev) => ({ ...prev, queueIndex: nextIdx }));
    createPlayer(q[nextIdx].videoId, q[nextIdx].track);
    persistQueue();
  }, [createPlayer]);

  const skipPrev = useCallback(() => {
    const q = queueRef.current;
    if (q.length === 0) return;
    const pos = playerRef.current?.getCurrentTime?.() ?? 0;
    if (pos > 3) {
      try { playerRef.current?.seekTo(0, true); } catch {}
      setState((prev) => ({ ...prev, position: 0 }));
      return;
    }
    if (shuffleRef.current && playHistoryRef.current.length > 0) {
      const histIdx = playHistoryRef.current.pop()!;
      if (histIdx < q.length) {
        queueIndexRef.current = histIdx;
        setState((s) => ({ ...s, queueIndex: histIdx }));
        createPlayer(q[histIdx].videoId, q[histIdx].track);
        persistQueue();
      }
      return;
    }
    const prevIdx = queueIndexRef.current - 1;
    if (prevIdx < 0) {
      if (repeatModeRef.current === "all") {
        const lastIdx = q.length - 1;
        queueIndexRef.current = lastIdx;
        setState((s) => ({ ...s, queueIndex: lastIdx }));
        createPlayer(q[lastIdx].videoId, q[lastIdx].track);
        persistQueue();
      }
      return;
    }
    queueIndexRef.current = prevIdx;
    const prev = q[prevIdx];
    setState((s) => ({ ...s, queueIndex: prevIdx }));
    createPlayer(prev.videoId, prev.track);
    persistQueue();
  }, [createPlayer]);

  const addToQueue = useCallback((item: QueueItem) => {
    if (!stateRef.current.active) {
      pendingVideoRef.current = { videoId: item.videoId, track: item.track };
      queueRef.current = [item];
      queueIndexRef.current = 0;
      setState((prev) => ({ ...prev, queue: [item], queueIndex: 0 }));
      createPlayer(item.videoId, item.track);
      return;
    }
    const newQueue = [...queueRef.current, item];
    queueRef.current = newQueue;
    setState((prev) => ({ ...prev, queue: newQueue }));
    persistQueue();
  }, [createPlayer]);

  const addToQueueNext = useCallback((item: QueueItem) => {
    if (!stateRef.current.active) {
      pendingVideoRef.current = { videoId: item.videoId, track: item.track };
      queueRef.current = [item];
      queueIndexRef.current = 0;
      setState((prev) => ({ ...prev, queue: [item], queueIndex: 0 }));
      createPlayer(item.videoId, item.track);
      return;
    }
    const insertAt = queueIndexRef.current + 1;
    const newQueue = [...queueRef.current];
    newQueue.splice(insertAt, 0, item);
    queueRef.current = newQueue;
    setState((prev) => ({ ...prev, queue: newQueue }));
    persistQueue();
  }, [createPlayer]);

  const removeFromQueue = useCallback((index: number) => {
    const q = [...queueRef.current];
    if (index < 0 || index >= q.length) return;
    const curIdx = queueIndexRef.current;
    if (index === curIdx) return;
    q.splice(index, 1);
    queueRef.current = q;
    const newIdx = index < curIdx ? curIdx - 1 : curIdx;
    queueIndexRef.current = newIdx;
    setState((prev) => ({ ...prev, queue: q, queueIndex: newIdx }));
    persistQueue();
  }, []);

  const clearQueue = useCallback(() => {
    playHistoryRef.current = [];
    const curIdx = queueIndexRef.current;
    const current = queueRef.current[curIdx];
    if (current) {
      queueRef.current = [current];
      queueIndexRef.current = 0;
      setState((prev) => ({ ...prev, queue: [current], queueIndex: 0 }));
    } else {
      queueRef.current = [];
      queueIndexRef.current = -1;
      setState((prev) => ({ ...prev, queue: [], queueIndex: -1 }));
    }
    persistQueue();
  }, []);

  const moveInQueue = useCallback((from: number, to: number) => {
    const q = [...queueRef.current];
    if (from < 0 || from >= q.length || to < 0 || to >= q.length) return;
    const [item] = q.splice(from, 1);
    q.splice(to, 0, item);
    queueRef.current = q;
    let newIdx = queueIndexRef.current;
    if (from === newIdx) newIdx = to;
    else if (from < newIdx && to >= newIdx) newIdx--;
    else if (from > newIdx && to <= newIdx) newIdx++;
    queueIndexRef.current = newIdx;
    setState((prev) => ({ ...prev, queue: q, queueIndex: newIdx }));
    persistQueue();
  }, []);

  const toggleShuffle = useCallback(() => {
    shuffleRef.current = !shuffleRef.current;
    setState((prev) => ({ ...prev, shuffle: shuffleRef.current }));
    persistQueue();
  }, []);

  const cycleRepeat = useCallback(() => {
    const modes: ("off" | "all" | "one")[] = ["off", "all", "one"];
    const cur = modes.indexOf(repeatModeRef.current);
    const next = modes[(cur + 1) % modes.length];
    repeatModeRef.current = next;
    setState((prev) => ({ ...prev, repeatMode: next }));
    persistQueue();
  }, []);

  // Wire up MediaSession action handlers
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler("play", () => resume());
      navigator.mediaSession.setActionHandler("pause", () => pause());
      navigator.mediaSession.setActionHandler("previoustrack", () => skipPrev());
      navigator.mediaSession.setActionHandler("nexttrack", () => skipNext());
      navigator.mediaSession.setActionHandler("stop", () => stop());
      navigator.mediaSession.setActionHandler("seekto", (details) => {
        if (details.seekTime != null) seek(details.seekTime);
      });
    } catch {}
    return () => {
      try {
        navigator.mediaSession.setActionHandler("play", null);
        navigator.mediaSession.setActionHandler("pause", null);
        navigator.mediaSession.setActionHandler("previoustrack", null);
        navigator.mediaSession.setActionHandler("nexttrack", null);
        navigator.mediaSession.setActionHandler("stop", null);
        navigator.mediaSession.setActionHandler("seekto", null);
      } catch {}
    };
  }, [resume, pause, skipPrev, skipNext, stop, seek]);

  // Android native media command handler (notification buttons)
  useEffect(() => {
    if (!isAndroidApp) return;
    const handler = (command: string) => {
      switch (command) {
        case "play": resume(); break;
        case "pause": pause(); break;
        case "next": skipNext(); break;
        case "prev": skipPrev(); break;
        case "stop": stop(); break;
        default:
          if (command.startsWith("seek:")) {
            const ms = parseInt(command.split(":")[1], 10);
            if (!isNaN(ms)) seek(ms / 1000);
          }
      }
    };
    (window as any).__qr8edMediaCommand = handler;
    return () => { delete (window as any).__qr8edMediaCommand; };
  }, [resume, pause, skipNext, skipPrev, stop, seek]);

  // Android external media scrobbler (Spotify, etc.)
  useEffect(() => {
    if (!isAndroidApp) return;
    const friendlyAppName = (pkg: string) => {
      const map: Record<string, string> = {
        "com.spotify.music": "Spotify",
        "com.google.android.apps.youtube.music": "YouTube Music",
        "com.apple.android.music": "Apple Music",
        "com.amazon.mp3": "Amazon Music",
        "deezer.android.app": "Deezer",
        "com.soundcloud.android": "SoundCloud",
        "com.pandora.android": "Pandora",
        "com.aspiro.tidal": "Tidal",
      };
      return map[pkg] ?? pkg.split(".").pop() ?? pkg;
    };
    let cachedArt: { key: string; url: string | null } = { key: "", url: null };
    const fetchArt = async (track: string, artist: string) => {
      const key = `${track}|${artist}`;
      if (cachedArt.key === key) return cachedArt.url;
      try {
        console.log("[qr8ed-ext] fetching art for:", track, artist);
        const r = await fetch(`/api/release-art?track=${encodeURIComponent(track)}&artist=${encodeURIComponent(artist)}`);
        if (r.ok) {
          const d = await r.json();
          console.log("[qr8ed-ext] art result:", d.image ? "found" : "null");
          cachedArt = { key, url: d.image ?? null };
          return cachedArt.url;
        }
        console.log("[qr8ed-ext] art fetch failed:", r.status);
      } catch (e) {
        console.error("[qr8ed-ext] art fetch error:", e);
      }
      cachedArt = { key, url: null };
      return null;
    };

    const dispatchLocal = (detail: Record<string, unknown>) => {
      window.dispatchEvent(new CustomEvent("qr8ed:external-media", { detail }));
    };

    const getAndroidAudioDevice = (): string | null => {
      try {
        const json = (window as any).QR8EDNative?.getActiveAudioDevice?.();
        if (json) {
          const dev = JSON.parse(json);
          return dev.name || null;
        }
      } catch {}
      return null;
    };

    const handler = async (event: { type: string; track: string; artist: string; album?: string; pkg: string; duration: number; position?: number; playing: boolean }) => { // album from Android native bridge
      if (!event.track || !event.artist) return;
      console.log("[qr8ed-ext]", event.type, event.track, "by", event.artist, "dur=" + event.duration, "pos=" + event.position);
      const appName = friendlyAppName(event.pkg);
      if (event.type === "scrobble") {
        fetch("/api/scrobble", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            track: event.track,
            artist: event.artist,
            release: event.album || null,
            source: "android-scrobble",
            clientId: "android",
            app: appName,
          }),
        }).then(async (r) => {
          const txt = await r.text().catch(() => "");
          console.log("[qr8ed-ext] scrobble response:", r.status, txt);
          if (r.ok) window.dispatchEvent(new Event("qr8ed:scrobbled"));
        }).catch((e) => console.error("[qr8ed-ext] scrobble fetch error:", e));
      }
      if (event.type === "media_detected" || event.type === "media_playing") {
        const posSeconds = event.position ? event.position / 1000 : 0;
        const durSeconds = event.duration > 0 ? event.duration / 1000 : 0;
        const cachedImage = cachedArt.key === `${event.track}|${event.artist}` ? cachedArt.url : null;
        dispatchLocal({
          track: event.track, artist: event.artist, release: event.album || null,
          image: cachedImage, playbackStatus: "playing",
          position: posSeconds, duration: durSeconds, app: appName,
        });
        const audioDevice = getAndroidAudioDevice();
        fetch("/api/media-status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            track: event.track, artist: event.artist, release: event.album || null,
            image: cachedImage, playbackStatus: "playing",
            position: posSeconds, duration: durSeconds, app: appName, audioDevice,
          }),
        }).then(r => { if (!r.ok) console.log("[qr8ed-ext] media-status error:", r.status); })
         .catch((e) => console.error("[qr8ed-ext] media-status fetch error:", e));
        if (!cachedImage) {
          fetchArt(event.track, event.artist).then((image) => {
            if (image) {
              dispatchLocal({
                track: event.track, artist: event.artist, release: event.album || null,
                image, playbackStatus: "playing",
                position: posSeconds, duration: durSeconds, app: appName,
              });
              fetch("/api/media-status", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  track: event.track, artist: event.artist, release: event.album || null,
                  image, playbackStatus: "playing",
                  position: posSeconds, duration: durSeconds, app: appName, audioDevice,
                }),
              }).catch(() => {});
            }
          });
        }
      }
      if (event.type === "media_paused") {
        const posSeconds = event.position ? event.position / 1000 : 0;
        const durSeconds = event.duration > 0 ? event.duration / 1000 : 0;
        const image = cachedArt.key === `${event.track}|${event.artist}` ? cachedArt.url : null;
        const pauseAudioDevice = getAndroidAudioDevice();
        dispatchLocal({
          track: event.track, artist: event.artist, release: event.album || null,
          image, playbackStatus: "paused",
          position: posSeconds, duration: durSeconds, app: appName,
        });
        fetch("/api/media-status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            track: event.track, artist: event.artist, release: event.album || null,
            image, playbackStatus: "paused",
            position: posSeconds, duration: durSeconds, app: appName, audioDevice: pauseAudioDevice,
          }),
        }).catch(() => {});
      }
    };
    (window as any).__qr8edExternalMedia = handler;
    return () => { delete (window as any).__qr8edExternalMedia; };
  }, []);

  // Android: poll /api/media-control for cross-device commands (web → Android)
  useEffect(() => {
    if (!isAndroidApp) return;
    const nativeBridge = (window as any).QR8EDNative;
    if (!nativeBridge?.externalMediaControl) return;
    let active = true;
    const poll = async () => {
      while (active) {
        try {
          const r = await fetch("/api/media-control");
          if (r.ok) {
            const data = await r.json();
            if (data.command) {
              if (data.command === "seek" && data.value != null) {
                nativeBridge.externalMediaSeek(Math.round(data.value * 1000));
              } else if (data.command === "volume" && data.value != null && nativeBridge.externalMediaVolume) {
                nativeBridge.externalMediaVolume(Math.round(data.value * 100));
              } else {
                nativeBridge.externalMediaControl(data.command);
              }
            }
          }
        } catch {}
        await new Promise(res => setTimeout(res, 3000));
      }
    };
    poll();
    return () => { active = false; };
  }, []);

  return (
    <YouTubePlayerContext.Provider value={{ ...state, play, pause, resume, stop, seek, changeVideo, playQueue, skipNext, skipPrev, addToQueue, addToQueueNext, removeFromQueue, clearQueue, moveInQueue, toggleShuffle, cycleRepeat }}>
      {children}
      {/* Hidden container for the YT iframe — always mounted */}
      <div className="h-0 w-0 overflow-hidden fixed pointer-events-none" aria-hidden="true">
        <div ref={containerRef} />
      </div>
    </YouTubePlayerContext.Provider>
  );
}
