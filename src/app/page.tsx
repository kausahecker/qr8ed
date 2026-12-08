"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Music } from "lucide-react";
import AppShell from "@/components/app-shell";
import EntityLink from "@/components/entity-link";

function useLyrics(track: string | null, artist: string | null) {
  const [lyrics, setLyrics] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const keyRef = useRef("");

  useEffect(() => {
    if (!track || !artist) {
      setLyrics(null);
      keyRef.current = "";
      return;
    }
    const key = `${track}|${artist}`;
    if (key === keyRef.current) return;
    keyRef.current = key;
    setLoading(true);
    setLyrics(null);

    const params = new URLSearchParams({ track, artist, type: "track" });
    fetch(`/api/music/resolve?${params}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.slug || keyRef.current !== key) return;
        return fetch(`/api/music/lyrics/${d.slug}`).then((r) => r.json());
      })
      .then((d) => {
        if (d?.lyrics && keyRef.current === key) setLyrics(d.lyrics);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [track, artist]);

  return { lyrics, loading };
}

type NowPlaying = {
  track: string;
  artist: string;
  album: string | null;
  image: string | null;
  device: string | null;
  app: string | null;
  source: string;
  timestamp: string;
};

type HistoryEntry = {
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

function DetailCard({
  track,
  artist,
  album,
  image,
  device,
  app,
  source,
  timestamp,
  isPlaying,
}: {
  track: string;
  artist: string;
  album: string | null;
  image: string | null;
  device: string | null;
  app: string | null;
  source: string;
  timestamp: string;
  isPlaying?: boolean;
}) {
  return (
    <div className="absolute left-full top-0 ml-4 w-72 z-50 pointer-events-none">
      <div className="rounded-xl bg-surface ring-1 ring-border shadow-2xl shadow-black/40 overflow-hidden">
        {image && (
          <img
            src={image}
            alt=""
            className="w-full aspect-square object-cover"
          />
        )}
        <div className="p-4 space-y-2.5">
          {isPlaying && (
            <div className="flex items-center gap-1.5 mb-1">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1DB954] opacity-40" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#1DB954]" />
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#1DB954]">
                Now Playing
              </span>
            </div>
          )}
          <div>
            <EntityLink
              track={track}
              artist={artist}
              album={album}
              type="track"
              className="pointer-events-auto text-sm font-semibold hover:text-accent transition-colors leading-tight"
            >
              {track}
            </EntityLink>
          </div>
          <div className="space-y-1 text-xs text-muted">
            <div className="flex items-center gap-2">
              <span className="text-muted/50 w-10 shrink-0">Artist</span>
              <EntityLink
                artist={artist}
                type="artist"
                className="pointer-events-auto hover:text-accent transition-colors truncate"
              >
                {artist}
              </EntityLink>
            </div>
            {album && (
              <div className="flex items-center gap-2">
                <span className="text-muted/50 w-10 shrink-0">Album</span>
                <EntityLink
                  artist={artist}
                  album={album}
                  type="album"
                  className="pointer-events-auto hover:text-accent transition-colors truncate"
                >
                  {album}
                </EntityLink>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="text-muted/50 w-10 shrink-0">When</span>
              <span>{isPlaying ? "Right now" : timeAgo(timestamp)}</span>
            </div>
            {(app || source) && (
              <div className="flex items-center gap-2">
                <span className="text-muted/50 w-10 shrink-0">App</span>
                <span>{app ?? sourceLabel(source)}</span>
              </div>
            )}
            {device && (
              <div className="flex items-center gap-2">
                <span className="text-muted/50 w-10 shrink-0">Device</span>
                <span>{device}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const [playing, setPlaying] = useState<NowPlaying[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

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

  const currentlyPlaying = playing.length > 0 ? playing[0] : null;
  const isHoveringHistory = hoveredId !== null;
  const { lyrics, loading: lyricsLoading } = useLyrics(
    currentlyPlaying?.track ?? null,
    currentlyPlaying?.artist ?? null
  );

  return (
    <AppShell>
      <div className="flex h-full">
        {/* Vertical album art timeline */}
        <div
          className="flex flex-col items-center gap-1 py-4 px-3 overflow-y-auto scrollbar-hide"
          onMouseLeave={() => setHoveredId(null)}
        >
          {/* Currently playing */}
          {currentlyPlaying && (
            <div
              className="relative group"
              onMouseEnter={() => setHoveredId("now-playing")}
              onMouseLeave={() => setHoveredId(null)}
            >
              <div
                className={`relative rounded-lg overflow-hidden ring-1 transition-all duration-300 cursor-pointer ${
                  !isHoveringHistory || hoveredId === "now-playing"
                    ? "w-16 h-16 ring-[#1DB954]/40 shadow-lg shadow-[#1DB954]/10"
                    : "w-12 h-12 ring-border/40 opacity-60"
                }`}
              >
                {currentlyPlaying.image ? (
                  <img
                    src={currentlyPlaying.image}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-accent/10">
                    <Music className="h-5 w-5 text-accent" />
                  </div>
                )}
                <span className="absolute top-1 right-1 flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1DB954] opacity-40" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#1DB954]" />
                </span>
              </div>
              {(!isHoveringHistory || hoveredId === "now-playing") && (
                <DetailCard
                  {...currentlyPlaying}
                  isPlaying
                />
              )}
            </div>
          )}

          {/* Divider between now playing and history */}
          {currentlyPlaying && history.length > 0 && (
            <div className="w-6 h-px bg-border/40 my-1" />
          )}

          {/* History entries */}
          {history.map((h) => (
            <div
              key={h.id}
              className="relative group"
              onMouseEnter={() => setHoveredId(h.id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              <div
                className={`relative rounded-lg overflow-hidden ring-1 transition-all duration-300 cursor-pointer ${
                  hoveredId === h.id
                    ? "w-16 h-16 ring-accent/40 shadow-lg shadow-accent/10"
                    : "w-12 h-12 ring-border/30 opacity-70 hover:opacity-90"
                }`}
              >
                {h.image ? (
                  <img
                    src={h.image}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-accent/10">
                    <Music className="h-4 w-4 text-accent" />
                  </div>
                )}
              </div>
              {hoveredId === h.id && (
                <DetailCard {...h} />
              )}
            </div>
          ))}

          {loading && history.length === 0 && !currentlyPlaying && (
            <div className="flex items-center justify-center h-full">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-accent" />
            </div>
          )}
        </div>

        {/* Lyrics area */}
        <div className="flex-1 overflow-y-auto scrollbar-hide py-8 px-6 sm:px-10">
          {currentlyPlaying && (
            <div className="max-w-xl">
              <div className="mb-6">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-1">
                  Now Playing
                </p>
                <p className="text-lg font-bold leading-tight">
                  {currentlyPlaying.track}
                </p>
                <p className="text-sm text-muted">
                  {currentlyPlaying.artist}
                </p>
              </div>
              {lyricsLoading && (
                <div className="flex items-center gap-2 text-muted text-sm">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-accent" />
                  Loading lyrics…
                </div>
              )}
              {lyrics && (
                <div className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap font-[inherit] select-text">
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
              )}
              {!lyricsLoading && !lyrics && (
                <p className="text-sm text-muted/50 italic">
                  No lyrics available
                </p>
              )}
            </div>
          )}
          {!currentlyPlaying && !loading && (
            <div className="flex items-center justify-center h-full text-muted/40 text-sm">
              Nothing playing right now
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
