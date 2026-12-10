"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Music, Headphones, Speaker, Car, Smartphone, Radio, Monitor } from "lucide-react";
import AppShell from "@/components/app-shell";
import EntityLink from "@/components/entity-link";
import SyncedLyrics from "@/components/synced-lyrics";
import { useMediaSSE } from "@/lib/use-media-sse";
import { useYouTubePlayer } from "@/lib/youtube-player-context";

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
  scrobbler: "API",
  web: "Web",
  youtube: "YouTube",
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
  const sseState = useMediaSSE();
  const yt = useYouTubePlayer();

  const fetchActivity = useCallback(() => {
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
    return () => clearInterval(interval);
  }, [fetchActivity]);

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
    app: "YouTube",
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

  return (
    <AppShell>
      <div className="flex h-full min-h-0">
        {/* Vertical album art timeline */}
        <div
          className="flex flex-col items-center gap-1.5 py-4 px-3 overflow-y-auto scrollbar-hide shrink-0 border-r border-border/30"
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
                  className={`relative rounded-lg overflow-hidden ring-1 transition-all duration-300 ${
                    !pickedEntry
                      ? `w-14 h-14 ${ytEntry ? "ring-[#FF0000]/50 shadow-lg shadow-[#FF0000]/10" : "ring-[#1DB954]/50 shadow-lg shadow-[#1DB954]/10"}`
                      : "w-11 h-11 ring-border/40 opacity-50"
                  }`}
                >
                  {(currentlyPlaying.image ?? history.find((h) => h.image && h.track === currentlyPlaying.track && h.artist === currentlyPlaying.artist)?.image) ? (
                    <img src={(currentlyPlaying.image ?? history.find((h) => h.image && h.track === currentlyPlaying.track && h.artist === currentlyPlaying.artist)?.image)!} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-accent/10">
                      <Music className="h-5 w-5 text-accent" />
                    </div>
                  )}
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
                className={`relative rounded-lg overflow-hidden ring-1 transition-all duration-300 ${
                  activeId === h.id
                    ? "w-14 h-14 ring-accent/50 shadow-lg shadow-accent/10"
                    : "w-11 h-11 ring-border/30 opacity-60 hover:opacity-80"
                }`}
              >
                {h.image ? (
                  <img src={h.image} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-accent/10">
                    <Music className="h-4 w-4 text-accent" />
                  </div>
                )}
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

        {/* Main content: track details + lyrics */}
        <div className="flex-1 overflow-y-auto scrollbar-hide min-w-0">
          {activeEntry ? (
            <div className="px-8 py-8 sm:px-12 max-w-2xl">
              {/* Track header */}
              <div className="flex gap-5 mb-8">
                {activeEntry.image && (
                  <img
                    src={activeEntry.image}
                    alt=""
                    className="w-24 h-24 rounded-lg object-cover ring-1 ring-border shadow-lg shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1 flex flex-col justify-center">
                  {isActivePlaying && (
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <span className="relative flex h-2 w-2">
                        <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-40 ${ytEntry ? "bg-[#FF0000]" : "bg-[#1DB954]"}`} />
                        <span className={`relative inline-flex h-2 w-2 rounded-full ${ytEntry ? "bg-[#FF0000]" : "bg-[#1DB954]"}`} />
                      </span>
                      <span className={`text-[10px] font-semibold uppercase tracking-wider ${ytEntry ? "text-[#FF0000]" : "text-[#1DB954]"}`}>
                        Now Playing
                      </span>
                    </div>
                  )}
                  <EntityLink
                    track={activeEntry.track}
                    artist={activeEntry.artist}
                    album={activeEntry.album}
                    type="track"
                    className="text-lg font-bold leading-tight hover:text-accent transition-colors truncate block"
                  >
                    {activeEntry.track}
                  </EntityLink>
                  <span className="text-sm text-muted truncate block mt-0.5">
                    {activeEntry.artist.split(/\s*(?:&|,|\bfeat\.?\b|\bft\.?\b|\bfeaturing\b)\s*/i).filter(Boolean).map((name, i, arr) => (
                      <span key={name.trim()}>
                        {i > 0 && (i === arr.length - 1 ? " & " : ", ")}
                        <EntityLink
                          artist={name.trim()}
                          type="artist"
                          className="hover:text-accent transition-colors"
                        >
                          {name.trim()}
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
                  <div className="flex items-center gap-3 mt-2 text-[11px] text-muted/50">
                    <span>{isActivePlaying ? "Right now" : timeAgo(activeEntry.timestamp)}</span>
                    {activeEntry.app && <span>{activeEntry.app}</span>}
                    {!activeEntry.app && activeEntry.source && (
                      <span>{sourceLabel(activeEntry.source)}</span>
                    )}
                    {isActivePlaying ? (
                      <span className="flex items-center gap-1">
                        {audioDevice ? (
                          <><DeviceIcon name={audioDevice} className="h-3 w-3" />{audioDevice}</>
                        ) : (
                          <><Monitor className="h-3 w-3" />{activeEntry.device ?? "This PC"}</>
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
                <div className="flex items-center gap-2 text-muted text-sm">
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
                <p className="text-sm text-muted/30 italic">
                  No lyrics available
                </p>
              )}
            </div>
          ) : (
            !loading && (
              <div className="flex items-center justify-center h-full text-muted/30 text-sm">
                No recent activity
              </div>
            )
          )}
        </div>
      </div>
    </AppShell>
  );
}
