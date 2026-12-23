"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Music, Headphones, Speaker, Car, Smartphone, Radio, Monitor, Play, Pause } from "lucide-react";
import { toast } from "sonner";
import AppShell from "@/components/app-shell";
import EntityLink from "@/components/entity-link";
import SyncedLyrics from "@/components/synced-lyrics";
import { useMediaSSE } from "@/lib/use-media-sse";
import { useYouTubePlayer } from "@/lib/youtube-player-context";
import { useImageColors } from "@/lib/use-image-color";

function titleCase(s: string) {
  return s === s.toLowerCase() ? s.replace(/\b\w/g, c => c.toUpperCase()) : s;
}

type Annotation = { body: string; referentText: string; votes: number };
type LyricsData = { plain: string | null; synced: string | null; geniusId: string | null; annotations: Annotation[] };
const lyricsCache = new Map<string, LyricsData>();

function useLyrics(track: string | null, artist: string | null) {
  const [lyrics, setLyrics] = useState<string | null>(null);
  const [syncedLyrics, setSyncedLyrics] = useState<string | null>(null);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [loading, setLoading] = useState(false);
  const keyRef = useRef("");

  useEffect(() => {
    if (!track || !artist) {
      setLyrics(null);
      setSyncedLyrics(null);
      setAnnotations([]);
      keyRef.current = "";
      return;
    }
    const key = `${track}|${artist}`;
    if (key === keyRef.current) return;
    keyRef.current = key;

    const cached = lyricsCache.get(key);
    if (cached) {
      setLyrics(cached.plain);
      setSyncedLyrics(cached.synced);
      setAnnotations(cached.annotations);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLyrics(null);
    setSyncedLyrics(null);
    setAnnotations([]);

    const params = new URLSearchParams({ track, artist, type: "track" });
    fetch(`/api/music/resolve?${params}`)
      .then((r) => r.json())
      .then(async (d) => {
        if (!d.slug || keyRef.current !== key) return;
        const lyricsRes = await fetch(`/api/music/lyrics/${d.slug}`).then((r) => r.json());
        if (keyRef.current !== key) return;

        const plain = lyricsRes?.lyrics ?? null;
        const synced = lyricsRes?.syncedLyrics ?? null;
        const geniusId = lyricsRes?.geniusId ?? null;

        // Fetch Genius annotations if we have a geniusId
        let anns: Annotation[] = [];
        if (geniusId) {
          try {
            const geniusRes = await fetch(`/api/music/genius/${geniusId}`).then((r) => r.ok ? r.json() : null);
            if (geniusRes?.annotations && keyRef.current === key) {
              anns = geniusRes.annotations;
            }
          } catch { /* ignore */ }
        }

        if (keyRef.current === key) {
          lyricsCache.set(key, { plain, synced, geniusId, annotations: anns });
          setLyrics(plain);
          setSyncedLyrics(synced);
          setAnnotations(anns);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [track, artist]);

  return { lyrics, syncedLyrics, annotations, loading };
}

type ActivityEntry = {
  id: string;
  track: string;
  artist: string;
  album: string | null;
  image: string | null;
  device: string | null;
  app: string | null;
  source: string;
  timestamp: string;
};

const SOURCE_LABELS: Record<string, string> = {
  "device-connector": "Desktop App",
  scrobbler: "Desktop",
  "android-media-listener": "Phone",
  web: "Web",
  youtube: "qr8ed",
};

function sourceLabel(source: string) {
  return SOURCE_LABELS[source] ?? source;
}

function DeviceIcon({ name, className }: { name: string; className?: string }) {
  const cn = className ?? "h-3 w-3";
  const lower = name.toLowerCase();
  if (lower.includes("buds") || lower.includes("earbud") || lower.includes("airpod") || lower.includes("headphone") || lower.includes("hesh") || lower.includes("anc"))
    return <Headphones className={cn} />;
  if (lower.includes("speaker") || lower.includes("flip") || lower.includes("jbl") || lower.includes("sonos") || lower.includes("echo") || lower.includes("move"))
    return <Speaker className={cn} />;
  if (lower.includes("car")) return <Car className={cn} />;
  if (lower.includes("phone") || lower.includes("oneplus") || lower.includes("samsung") || lower.includes("pixel"))
    return <Smartphone className={cn} />;
  return <Radio className={cn} />;
}

function MiniVinyl({ image, size, spinning }: { image: string | null; size: number; spinning?: boolean }) {
  const grooveStyle = {
    background: `
      radial-gradient(circle at center, transparent 36%, #18181b 37%, #18181b 38%, transparent 39%),
      radial-gradient(circle at center, transparent 52%, #1f1f23 52.5%, #1f1f23 53%, transparent 53.5%),
      radial-gradient(circle at center, transparent 68%, #18181b 68.5%, #18181b 69%, transparent 69.5%),
      radial-gradient(circle at center, transparent 84%, #1f1f23 84.5%, #1f1f23 85%, transparent 85.5%),
      radial-gradient(circle, #111113 98%, #09090b 100%)
    `,
    boxShadow: "0 0 0 1px #1f1f23",
  };
  return (
    <div
      className={`relative rounded-full ${spinning ? "animate-[spin_8s_linear_infinite]" : ""}`}
      style={{ ...grooveStyle, width: size, height: size }}
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="rounded-full overflow-hidden ring-1 ring-[#2a2a2e]" style={{ width: size * 0.42, height: size * 0.42 }}>
          {image ? (
            <img src={image} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full bg-surface flex items-center justify-center">
              <Music className="h-3 w-3 text-muted" />
            </div>
          )}
        </div>
      </div>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-1 w-1 rounded-full bg-background ring-1 ring-[#2a2a2e]" />
    </div>
  );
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
  const [playing, setPlaying] = useState<ActivityEntry[]>([]);
  const [history, setHistory] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [audioDevice, setAudioDevice] = useState<string | null>(null);
  const androidActiveRef = useRef<ActivityEntry | null>(null);
  const sseState = useMediaSSE();
  const yt = useYouTubePlayer();

  const fetchActivity = useCallback(() => {
    const androidEntry = androidActiveRef.current;
    if (androidEntry) {
      // Android is actively playing — skip server poll entirely to prevent flickering.
      // The Android CustomEvent listener already keeps `playing` up to date.
      return;
    }
    fetch("/api/scrobble/activity")
      .then((r) => r.json())
      .then((d) => {
        const nowPlaying: ActivityEntry[] = d.playing ?? [];
        setPlaying(nowPlaying);
        const raw: ActivityEntry[] = d.history ?? [];
        const seen = new Set<string>();
        for (const p of nowPlaying) {
          seen.add(`${p.track.toLowerCase().trim()}|${p.artist.toLowerCase().trim()}`);
        }
        const deduped = raw.filter((h) => {
          const key = `${h.track.toLowerCase().trim()}|${h.artist.toLowerCase().trim()}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        setHistory(deduped);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchActivity();
    const interval = setInterval(fetchActivity, 10000);
    const onScrobbled = () => fetchActivity();
    window.addEventListener("qr8ed:scrobbled", onScrobbled);
    return () => { clearInterval(interval); window.removeEventListener("qr8ed:scrobbled", onScrobbled); };
  }, [fetchActivity]);

  // Android: listen for external media events directly for instant updates
  const lastAndroidTrackRef = useRef<string>("");
  useEffect(() => {
    const onExtMedia = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (!d?.track) return;
      const entry: ActivityEntry = {
        id: `android-${d.track}-${d.artist}`,
        track: d.track,
        artist: d.artist,
        album: d.album || null,
        image: d.image || null,
        device: null,
        app: d.app || "External",
        source: "android",
        timestamp: new Date().toISOString(),
      };
      if (d.playbackStatus === "paused") {
        androidActiveRef.current = null;
        // On pause, fetch to restore server-based state
        fetch("/api/scrobble/activity")
          .then((r) => r.json())
          .then((data) => {
            setPlaying(data.playing ?? []);
            const raw: ActivityEntry[] = data.history ?? [];
            const seen = new Set<string>();
            for (const p of (data.playing ?? [])) {
              seen.add(`${p.track.toLowerCase().trim()}|${p.artist.toLowerCase().trim()}`);
            }
            setHistory(raw.filter((h: ActivityEntry) => {
              const key = `${h.track.toLowerCase().trim()}|${h.artist.toLowerCase().trim()}`;
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            }));
          })
          .catch(() => {});
      } else {
        androidActiveRef.current = entry;
      }
      setPlaying((prev) => {
        const current = prev[0];
        if (current && current.track === d.track && current.artist === d.artist) {
          if (d.image && !current.image) return [{ ...current, image: d.image }, ...prev.slice(1)];
          return prev;
        }
        return [entry, ...prev.filter(p => p.track !== d.track || p.artist !== d.artist)];
      });
      // On track change, fetch history (but not playing) to keep history list fresh
      const trackKey = `${d.track}|${d.artist}`;
      if (trackKey !== lastAndroidTrackRef.current) {
        lastAndroidTrackRef.current = trackKey;
        fetch("/api/scrobble/activity")
          .then((r) => r.json())
          .then((data) => {
            const raw: ActivityEntry[] = data.history ?? [];
            const currentAndroid = androidActiveRef.current;
            const seen = new Set<string>();
            if (currentAndroid) {
              seen.add(`${currentAndroid.track.toLowerCase().trim()}|${currentAndroid.artist.toLowerCase().trim()}`);
            }
            setHistory(raw.filter((h: ActivityEntry) => {
              const key = `${h.track.toLowerCase().trim()}|${h.artist.toLowerCase().trim()}`;
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            }));
          })
          .catch(() => {});
      }
    };
    window.addEventListener("qr8ed:external-media", onExtMedia);
    return () => window.removeEventListener("qr8ed:external-media", onExtMedia);
  }, []);

  // Desktop: poll native audio device; Web: use SSE for real-time track + device updates
  useEffect(() => {
    const connector = (window as { deviceConnector?: { getActiveAudioDevice?: () => Promise<{ name: string; isBluetooth: boolean } | null> } }).deviceConnector;
    if (connector?.getActiveAudioDevice) {
      const poll = async () => {
        const dev = await connector.getActiveAudioDevice!().catch(() => null);
        setAudioDevice(dev?.isBluetooth ? dev.name : null);
      };
      poll();
      const interval = setInterval(poll, 5000);
      return () => clearInterval(interval);
    }

    // Web: SSE handled by shared useMediaSSE hook below
  }, [fetchActivity]);

  // Web: react to shared SSE media state
  useEffect(() => {
    const connector = (window as { deviceConnector?: unknown }).deviceConnector;
    if (connector || !sseState) return;
    setAudioDevice(sseState.audioDevice ?? null);
    if (sseState.track && sseState.playbackStatus === "playing") {
      setPlaying((prev) => {
        const current = prev[0];
        if (current && current.track === sseState.track && current.artist === sseState.artist) return prev;
        fetchActivity();
        return prev;
      });
    }
  }, [sseState, fetchActivity]);

  const ytEntry: ActivityEntry | null = yt.active && yt.track ? {
    id: `yt-${yt.videoId}`,
    track: yt.track.name,
    artist: yt.track.artistName,
    album: yt.track.albumName ?? null,
    image: yt.track.image ?? null,
    device: null,
    app: "qr8ed",
    source: "youtube",
    timestamp: new Date().toISOString(),
  } : null;

  const currentlyPlaying = ytEntry ?? (playing.length > 0 ? playing[0] : null);

  // The "active" entry: hovered history item, or currently playing, or most recent history
  const activeId = pinnedId ?? hoveredId;
  const pickedEntry = activeId
    ? history.find((h) => h.id === activeId) ?? null
    : null;
  const rawActive = pickedEntry ?? currentlyPlaying ?? history[0] ?? null;
  const isActivePlaying = !pickedEntry && !!currentlyPlaying;

  // If the active entry has no image, try to find it from a history entry for the same track
  const activeEntry = rawActive
    ? {
        ...rawActive,
        image:
          rawActive.image ??
          history.find(
            (h) =>
              h.image &&
              h.track === rawActive.track &&
              h.artist === rawActive.artist
          )?.image ??
          null,
      }
    : null;

  const { lyrics, syncedLyrics, annotations, loading: lyricsLoading } = useLyrics(
    activeEntry?.track ?? null,
    activeEntry?.artist ?? null
  );

  const artColors = useImageColors(activeEntry?.image);
  const showVideo = yt.active && yt.videoId && isActivePlaying && !!ytEntry;
  const [resolving, setResolving] = useState(false);

  const playActiveTrack = useCallback(async () => {
    if (!activeEntry) return;
    const ytIsThis = yt.active && yt.track?.name === activeEntry.track && yt.track?.artistName === activeEntry.artist;
    if (ytIsThis) { yt.playing ? yt.pause() : yt.resume(); return; }
    setResolving(true);
    try {
      const params = new URLSearchParams({ track: activeEntry.track, artist: activeEntry.artist });
      const res = await fetch(`/api/music/youtube?${params}`).then((r) => r.json());
      if (!res.videoId) { toast("Song currently unavailable"); return; }
      const resolveRes = await fetch(`/api/music/resolve?${new URLSearchParams({ track: activeEntry.track, artist: activeEntry.artist, type: "track" })}`).then((r) => r.json());
      yt.play(res.videoId, {
        name: activeEntry.track,
        artistName: activeEntry.artist,
        albumName: activeEntry.album ?? null,
        image: activeEntry.image ?? null,
        slug: resolveRes?.slug ?? activeEntry.track.toLowerCase().replace(/\s+/g, "-"),
      });
    } catch { toast("Failed to play"); }
    finally { setResolving(false); }
  }, [activeEntry, yt]);

  return (
    <AppShell>
      {artColors && (
        <div
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-1000"
          style={{
            background: [
              `radial-gradient(ellipse 80% 80% at 20% 0%, rgba(${artColors.primary}, 0.25) 0%, transparent 70%)`,
              `radial-gradient(ellipse 70% 70% at 80% 0%, rgba(${artColors.secondary}, 0.2) 0%, transparent 70%)`,
              `radial-gradient(ellipse 60% 60% at 50% 10%, rgba(${artColors.tertiary}, 0.15) 0%, transparent 60%)`,
            ].join(", "),
          }}
        />
      )}
      <div className="relative z-10 flex flex-col sm:flex-row h-full min-h-0">
        {/* Mobile: horizontal album art timeline */}
        {(currentlyPlaying || history.length > 0) && (
          <div className="flex sm:hidden items-center gap-2 px-3 py-2.5 overflow-x-auto scrollbar-hide shrink-0 border-b border-border/40">
            {currentlyPlaying && (
              <>
                <div
                  className="relative cursor-pointer shrink-0"
                  onClick={() => { setPinnedId(null); setHoveredId(null); }}
                >
                  <div className={`relative transition-all duration-300 ${!pickedEntry ? "opacity-100" : "opacity-50"}`}>
                    <div className="rounded-lg overflow-hidden ring-1 ring-border/50 h-11 w-11">
                      {(currentlyPlaying.image ?? history.find((h) => h.image && h.track === currentlyPlaying.track && h.artist === currentlyPlaying.artist)?.image) ? (
                        <img src={(currentlyPlaying.image ?? history.find((h) => h.image && h.track === currentlyPlaying.track && h.artist === currentlyPlaying.artist)?.image)!} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="h-full w-full bg-surface flex items-center justify-center">
                          <Music className="h-3.5 w-3.5 text-muted" />
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                    <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-40 ${ytEntry ? "bg-[#FF0000]" : "bg-[#1DB954]"}`} />
                    <span className={`relative inline-flex h-2 w-2 rounded-full ${ytEntry ? "bg-[#FF0000]" : "bg-[#1DB954]"}`} />
                  </span>
                </div>
                {history.length > 0 && <div className="h-6 w-px bg-border/40 shrink-0" />}
              </>
            )}
            {history.map((h) => (
              <div
                key={h.id}
                className="relative cursor-pointer shrink-0"
                onClick={() => setPinnedId(pinnedId === h.id ? null : h.id)}
              >
                <div className={`transition-all duration-300 ${activeId === h.id ? "opacity-100 scale-105" : "opacity-50"}`}>
                  <div className="rounded-lg overflow-hidden ring-1 ring-border/50 h-10 w-10">
                    {h.image ? (
                      <img src={h.image} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full bg-surface flex items-center justify-center">
                        <Music className="h-3.5 w-3.5 text-muted" />
                      </div>
                    )}
                  </div>
                </div>
                {activeId === h.id && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-accent" />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Desktop: vertical album art timeline */}
        <div
          className="hidden sm:flex flex-col items-center gap-1.5 py-4 px-3 overflow-y-auto scrollbar-hide shrink-0 border-r border-border/40"
          onMouseLeave={() => setHoveredId(null)}
        >
          {/* Currently playing indicator */}
          {currentlyPlaying && (
            <>
              <div
                className="relative cursor-pointer"
                onMouseEnter={() => { if (!pinnedId) setHoveredId(null); }}
                onClick={() => { setPinnedId(null); setHoveredId(null); }}
              >
                <div
                  className={`relative transition-all duration-300 ${
                    !pickedEntry ? "opacity-100" : "opacity-50"
                  }`}
                >
                  <div className="rounded-lg overflow-hidden ring-1 ring-border/50" style={{ width: !pickedEntry ? 52 : 44, height: !pickedEntry ? 52 : 44 }}>
                    {(currentlyPlaying.image ?? history.find((h) => h.image && h.track === currentlyPlaying.track && h.artist === currentlyPlaying.artist)?.image) ? (
                      <img src={(currentlyPlaying.image ?? history.find((h) => h.image && h.track === currentlyPlaying.track && h.artist === currentlyPlaying.artist)?.image)!} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full bg-surface flex items-center justify-center">
                        <Music className="h-4 w-4 text-muted" />
                      </div>
                    )}
                  </div>
                </div>
                <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                  <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-40 ${ytEntry ? "bg-[#FF0000]" : "bg-[#1DB954]"}`} />
                  <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${ytEntry ? "bg-[#FF0000]" : "bg-[#1DB954]"}`} />
                </span>
              </div>
              {history.length > 0 && (
                <div className="w-6 h-px bg-border/40 my-0.5" />
              )}
            </>
          )}

          {/* History entries */}
          {history.map((h) => (
            <div
              key={h.id}
              className="relative cursor-pointer group"
              onMouseEnter={() => { if (!pinnedId) setHoveredId(h.id); }}
              onClick={() => setPinnedId(pinnedId === h.id ? null : h.id)}
              title={h.device ? `${h.track} — ${h.device}` : h.track}
            >
              <div
                className={`relative transition-all duration-300 ${
                  activeId === h.id
                    ? "opacity-100"
                    : "opacity-60 hover:opacity-80"
                }`}
              >
                <div className="rounded-lg overflow-hidden ring-1 ring-border/50" style={{ width: activeId === h.id ? 52 : 44, height: activeId === h.id ? 52 : 44 }}>
                  {h.image ? (
                    <img src={h.image} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="h-full w-full bg-surface flex items-center justify-center">
                      <Music className="h-4 w-4 text-muted" />
                    </div>
                  )}
                </div>
              </div>
              {h.device && (
                <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-surface ring-1 ring-border/50 text-muted-foreground">
                  <DeviceIcon name={h.device} className="h-2.5 w-2.5" />
                </span>
              )}
              {pinnedId === h.id && !h.device && (
                <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-accent" />
              )}
            </div>
          ))}

          {loading && history.length === 0 && !currentlyPlaying && (
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-accent" />
          )}
        </div>

        {/* Main content: track details + lyrics (left) + video (right) */}
        <div className="flex-1 overflow-y-auto scrollbar-hide min-w-0">
          {activeEntry ? (
            <div className="flex min-h-full">
              {/* Left column: hero + lyrics */}
              <div className={`flex-1 min-w-0 px-4 py-4 sm:px-12 sm:py-8 ${showVideo ? "max-w-2xl" : "max-w-2xl"}`}>
                {/* Track header */}
                <div className="flex flex-col items-center sm:flex-row sm:items-start gap-4 sm:gap-5 mb-6 sm:mb-8">
                  <div className="shrink-0 relative group cursor-pointer" onClick={playActiveTrack}>
                    <MiniVinyl
                      image={activeEntry.image ?? null}
                      size={96}
                      spinning={isActivePlaying}
                    />
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className={`h-10 w-10 rounded-full flex items-center justify-center shadow-lg backdrop-blur-sm ${resolving ? "bg-white/20" : (yt.active && yt.track?.name === activeEntry.track && yt.track?.artistName === activeEntry.artist) ? (yt.playing ? "bg-white/20" : "bg-red-500/90") : "bg-red-500/90"}`}>
                        {resolving ? (
                          <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        ) : (yt.active && yt.playing && yt.track?.name === activeEntry.track && yt.track?.artistName === activeEntry.artist) ? (
                          <Pause className="h-4 w-4 text-white" fill="white" />
                        ) : (
                          <Play className="h-4 w-4 text-white ml-0.5" fill="white" />
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="min-w-0 flex-1 flex flex-col justify-center items-center sm:items-start text-center sm:text-left">
                    {isActivePlaying && (
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <span className="relative flex h-2 w-2">
                          <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-40 ${ytEntry ? "bg-[#FF0000]" : "bg-[#1DB954]"}`} />
                          <span className={`relative inline-flex h-2 w-2 rounded-full ${ytEntry ? "bg-[#FF0000]" : "bg-[#1DB954]"}`} />
                        </span>
                        <span className={`text-[10px] font-semibold uppercase tracking-widest ${ytEntry ? "text-[#FF0000]" : "text-[#1DB954]"}`}>
                          Now Playing
                        </span>
                      </div>
                    )}
                    <EntityLink
                      track={activeEntry.track}
                      artist={activeEntry.artist}
                      album={activeEntry.album}
                      type="track"
                      className="text-base sm:text-lg font-bold leading-tight hover:text-accent transition-colors truncate block"
                    >
                      {activeEntry.track}
                    </EntityLink>
                    <span className="text-sm text-muted truncate block mt-0.5">
                      {activeEntry.artist.split(/\s*(?:&(?!\s*the\b)|,|\bfeat\.?\b|\bft\.?\b|\bfeaturing\b)\s*/i).filter(Boolean).map((name, i, arr) => (
                        <span key={name.trim()}>
                          {i > 0 && (i === arr.length - 1 ? " & " : ", ")}
                          <EntityLink
                            artist={name.trim()}
                            type="artist"
                            className="hover:text-accent transition-colors"
                          >
                            {titleCase(name.trim())}
                          </EntityLink>
                        </span>
                      ))}
                    </span>
                    {activeEntry.album && (
                      <EntityLink
                        artist={activeEntry.artist}
                        album={activeEntry.album}
                        type="album"
                        className="text-xs text-muted/60 hover:text-accent transition-colors truncate block mt-0.5"
                      >
                        {activeEntry.album}
                      </EntityLink>
                    )}
                    <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground/50">
                      <span>{isActivePlaying ? "Right now" : timeAgo(activeEntry.timestamp)}</span>
                      {activeEntry.app && <span>{activeEntry.app}</span>}
                      {!activeEntry.app && activeEntry.source && (
                        <span>{sourceLabel(activeEntry.source)}</span>
                      )}
                      {isActivePlaying ? (
                        <span className="flex items-center gap-1">
                          {audioDevice ? (
                            <><DeviceIcon name={audioDevice} className="h-3 w-3" />{audioDevice}</>
                          ) : activeEntry.source === "youtube" || activeEntry.app === "qr8ed" ? (
                            typeof navigator !== "undefined" && /android/i.test(navigator.userAgent)
                              ? <><Smartphone className="h-3 w-3" />This Phone</>
                              : <><Monitor className="h-3 w-3" />This PC</>
                          ) : (
                            typeof navigator !== "undefined" && /android/i.test(navigator.userAgent)
                              ? <><Smartphone className="h-3 w-3" />{activeEntry.device ?? "This Phone"}</>
                              : <><Monitor className="h-3 w-3" />{activeEntry.device ?? "This PC"}</>
                          )}
                        </span>
                      ) : activeEntry.device ? (
                        <span className="flex items-center gap-1">
                          <DeviceIcon name={activeEntry.device} className="h-3 w-3" />
                          {activeEntry.device}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Lyrics */}
                {lyricsLoading && (
                  <div className="flex items-center gap-2 text-muted-foreground text-sm">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-accent" />
                    Loading lyrics…
                  </div>
                )}
                {syncedLyrics ? (
                  <SyncedLyrics
                    syncedLyrics={syncedLyrics}
                    plainLyrics={lyrics}
                    trackName={activeEntry.track}
                    artistName={activeEntry.artist}
                    annotations={annotations}
                    isLive={isActivePlaying}
                    youtubePosition={ytEntry && isActivePlaying ? yt.position : undefined}
                    youtubeIsPlaying={ytEntry && isActivePlaying ? yt.playing : undefined}
                  />
                ) : lyrics ? (
                  <div className="text-[13px] text-muted-foreground/80 leading-relaxed whitespace-pre-wrap select-text">
                    {lyrics.split("\n\n").map((stanza, i) => (
                      <p key={i} className="mb-5 last:mb-0">
                        {stanza.split("\n").map((line, j) => (
                          <span key={j}>
                            {line}
                            {j < stanza.split("\n").length - 1 && <br />}
                          </span>
                        ))}
                      </p>
                    ))}
                  </div>
                ) : null}
                {!lyricsLoading && !lyrics && !syncedLyrics && (
                  <p className="text-sm text-muted-foreground/40 italic">
                    No lyrics available
                  </p>
                )}
              </div>

              {/* Right column: YouTube video (sticky) */}
              {showVideo && (
                <div className="hidden lg:block w-[420px] xl:w-[480px] 2xl:w-[540px] shrink-0 py-8 pr-6">
                  <div className="sticky top-8">
                    <div className="rounded-xl overflow-hidden ring-1 ring-white/[0.08] shadow-2xl aspect-video pointer-events-none">
                      <iframe
                        key={yt.videoId}
                        src={`https://www.youtube.com/embed/${yt.videoId}?autoplay=1&mute=1&controls=0&modestbranding=1&showinfo=0&rel=0&disablekb=1&fs=0&iv_load_policy=3&loop=1&playlist=${yt.videoId}`}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
                        tabIndex={-1}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            !loading && (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground/40">
                <Music className="h-14 w-14 mb-4 opacity-30" />
                <p className="text-sm font-medium">No recent activity</p>
                <p className="text-xs mt-1">Play some music to see it here</p>
              </div>
            )
          )}
        </div>
      </div>
    </AppShell>
  );
}
