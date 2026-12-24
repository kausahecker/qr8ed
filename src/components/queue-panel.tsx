"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Search, X, ListMusic, Music, Plus, Disc3, Loader2, Trash2, ListPlus, GripVertical, ArrowUp } from "lucide-react";
import { useYouTubePlayer } from "@/lib/youtube-player-context";
import { toast } from "sonner";

type SearchTrack = { id: string; name: string; artist: string; release: string; image?: string; duration_ms: number };
type SearchRelease = { id: string; name: string; artist: string; image?: string; totalTracks: number };
type SearchPlaylist = { id: string; name: string; owner: string; image?: string; totalTracks: number };
type SearchResults = { tracks: SearchTrack[]; releases: SearchRelease[]; playlists: SearchPlaylist[] };

async function resolveYouTube(track: string, artist: string): Promise<string | null> {
  try {
    const res = await fetch(`/api/music/youtube?track=${encodeURIComponent(track)}&artist=${encodeURIComponent(artist)}`);
    if (res.status === 503) {
      toast.error("YouTube API quota exhausted — try again later");
      return null;
    }
    const data = await res.json();
    return data.videoId ?? null;
  } catch { return null; }
}

async function batchResolve(
  tracks: { name: string; artist: string; release: string; image?: string }[],
  yt: ReturnType<typeof useYouTubePlayer>,
) {
  let added = 0;
  const batchSize = 5;
  for (let i = 0; i < tracks.length; i += batchSize) {
    const batch = tracks.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map((t) => resolveYouTube(t.name, t.artist)),
    );
    for (let j = 0; j < batch.length; j++) {
      const videoId = results[j];
      if (videoId) {
        const t = batch[j];
        yt.addToQueue({ videoId, track: { name: t.name, artistName: t.artist, releaseName: t.release, image: t.image ?? null, slug: "" } });
        added++;
      }
    }
  }
  return added;
}

export default function QueuePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const yt = useYouTubePlayer();
  const [tab, setTab] = useState<"queue" | "search">("queue");
  const [query, setQuery] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({});

  useEffect(() => {
    if (!open || !panelRef.current) return;
    const parent = panelRef.current.parentElement;
    if (!parent) return;
    const measure = () => {
      const rect = parent.getBoundingClientRect();
      setPanelStyle({ bottom: `${window.innerHeight - rect.top}px`, left: `${rect.left}px`, width: `${rect.width}px` });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open]);
  const [results, setResults] = useState<SearchResults | null>(null);
  const [searching, setSearching] = useState(false);
  const [addingTrack, setAddingTrack] = useState<string | null>(null);
  const [addingCollection, setAddingCollection] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && tab === "search") {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open, tab]);

  const doSearch = useCallback((q: string) => {
    if (!q.trim()) { setResults(null); return; }
    setSearching(true);
    fetch(`/api/spotify/search?q=${encodeURIComponent(q.trim())}`)
      .then((r) => r.json())
      .then((d) => setResults({ tracks: d.tracks ?? [], releases: d.releases ?? [], playlists: d.playlists ?? [] }))
      .catch(() => setResults(null))
      .finally(() => setSearching(false));
  }, []);

  const onQueryChange = (val: string) => {
    setQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(val), 300);
  };

  const queueTrack = async (t: SearchTrack) => {
    setAddingTrack(t.id);
    const videoId = await resolveYouTube(t.name, t.artist);
    if (videoId) {
      yt.addToQueue({ videoId, track: { name: t.name, artistName: t.artist, releaseName: t.release, image: t.image ?? null, slug: "" } });
      toast("Added to queue");
    } else {
      toast("Song currently unavailable");
    }
    setAddingTrack(null);
  };

  const queueRelease = async (release: SearchRelease) => {
    setAddingCollection(release.id);
    try {
      const res = await fetch(`/api/spotify/releases/${release.id}/tracks`);
      const data = await res.json();
      const tracks = (data.tracks ?? []).map((t: { name: string; artist: string; release?: string; image?: string }) => ({
        name: t.name, artist: t.artist, release: release.name, image: t.image ?? release.image,
      }));
      const added = await batchResolve(tracks, yt);
      if (added > 0) toast(`Added ${added} track${added !== 1 ? "s" : ""} to queue`);
      else toast("No tracks could be resolved");
    } catch { toast("Failed to load release tracks"); }
    setAddingCollection(null);
  };

  const queuePlaylist = async (playlist: SearchPlaylist) => {
    setAddingCollection(playlist.id);
    try {
      const res = await fetch(`/api/spotify/playlists/${playlist.id}`);
      const data = await res.json();
      const tracks = (data.tracks ?? []).map((t: { name: string; artists: string; release?: string; image?: string }) => ({
        name: t.name, artist: t.artists, release: t.release ?? "", image: t.image ?? playlist.image,
      }));
      const added = await batchResolve(tracks, yt);
      if (added > 0) toast(`Added ${added} track${added !== 1 ? "s" : ""} to queue`);
      else toast("No tracks could be resolved");
    } catch { toast("Failed to load playlist tracks"); }
    setAddingCollection(null);
  };

  if (!open) return null;

  const upcomingCount = yt.queue.length - (yt.queueIndex + 1);

  return (
    <div ref={panelRef} className="fixed z-50 flex flex-col rounded-t-2xl border-t border-border/60 bg-surface backdrop-blur-xl shadow-2xl" style={{ ...panelStyle, maxHeight: "65vh", animation: "slideUp 200ms ease-out", willChange: "transform" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/40">
        <div className="flex items-center gap-1 rounded-lg bg-surface-hover p-0.5">
          <button
            onClick={() => setTab("queue")}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${tab === "queue" ? "bg-accent text-white" : "text-muted-foreground hover:text-foreground active:text-foreground"}`}
          >
            <ListMusic className="h-3 w-3 inline mr-1" />
            Queue{upcomingCount > 0 ? ` (${upcomingCount})` : ""}
          </button>
          <button
            onClick={() => setTab("search")}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${tab === "search" ? "bg-accent text-white" : "text-muted-foreground hover:text-foreground active:text-foreground"}`}
          >
            <Search className="h-3 w-3 inline mr-1" />
            Search
          </button>
        </div>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground active:text-foreground transition-colors p-1 rounded-md hover:bg-surface-hover active:bg-surface-hover">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {tab === "queue" ? (
          <QueueTab yt={yt} />
        ) : (
          <div className="flex flex-col">
            {/* Search input */}
            <div className="sticky top-0 z-10 bg-surface/95 backdrop-blur-sm px-3 py-2 border-b border-border/30">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => onQueryChange(e.target.value)}
                  placeholder="Search tracks, releases, playlists..."
                  className="w-full rounded-lg bg-surface-hover border border-border/50 pl-8 pr-8 py-2 text-xs text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-accent/50"
                />
                {query && (
                  <button onClick={() => { setQuery(""); setResults(null); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground active:text-foreground">
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Results */}
            <div className="px-3 py-2">
              {searching && (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-accent" />
                </div>
              )}
              {!searching && !results && !query && (
                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                  <Search className="h-8 w-8 mb-2 opacity-30" />
                  <p className="text-xs">Search for songs, releases, or playlists to add</p>
                </div>
              )}
              {!searching && results && (
                <>
                  {results.tracks.length === 0 && results.releases.length === 0 && results.playlists.length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-6">No results found</p>
                  )}

                  {/* Tracks */}
                  {results.tracks.length > 0 && (
                    <div className="mb-3">
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 px-1">Tracks</p>
                      {results.tracks.slice(0, 6).map((t) => (
                        <div key={t.id} className="flex items-center gap-2.5 px-1 py-1.5 rounded-md hover:bg-surface-hover active:bg-surface-hover transition-colors group/sr">
                          {t.image ? (
                            <img src={t.image} alt="" className="h-8 w-8 rounded-sm ring-1 ring-border/50 shrink-0 object-cover" />
                          ) : (
                            <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-surface-hover ring-1 ring-border/50 shrink-0"><Music className="h-3 w-3 text-muted" /></div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-medium truncate">{t.name}</p>
                            <p className="text-[9px] text-muted-foreground truncate">{t.artist}</p>
                          </div>
                          <button
                            onClick={() => queueTrack(t)}
                            disabled={addingTrack === t.id}
                            className="sm:opacity-0 sm:group-hover/sr:opacity-100 text-muted-foreground hover:text-accent transition-all shrink-0 p-1 rounded hover:bg-accent/10 disabled:opacity-50"
                            title="Add to queue"
                          >
                            {addingTrack === t.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Releases */}
                  {results.releases.length > 0 && (
                    <div className="mb-3">
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 px-1">Releases</p>
                      {results.releases.slice(0, 4).map((a) => (
                        <div key={a.id} className="flex items-center gap-2.5 px-1 py-1.5 rounded-md hover:bg-surface-hover active:bg-surface-hover transition-colors group/sr">
                          {a.image ? (
                            <img src={a.image} alt="" className="h-8 w-8 rounded-sm ring-1 ring-border/50 shrink-0 object-cover" />
                          ) : (
                            <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-surface-hover ring-1 ring-border/50 shrink-0"><Disc3 className="h-3 w-3 text-muted" /></div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-medium truncate">{a.name}</p>
                            <p className="text-[9px] text-muted-foreground truncate">{a.artist} · {a.totalTracks} {a.totalTracks === 1 ? "track" : "tracks"}</p>
                          </div>
                          <button
                            onClick={() => queueRelease(a)}
                            disabled={addingCollection === a.id}
                            className="sm:opacity-0 sm:group-hover/sr:opacity-100 text-muted-foreground hover:text-accent transition-all shrink-0 px-2 py-1 rounded text-[9px] font-medium hover:bg-accent/10 disabled:opacity-50 flex items-center gap-1"
                            title="Queue all tracks"
                          >
                            {addingCollection === a.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <><ListPlus className="h-3 w-3" /> Queue</>}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Playlists */}
                  {results.playlists.length > 0 && (
                    <div className="mb-3">
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 px-1">Playlists</p>
                      {results.playlists.slice(0, 4).map((p) => (
                        <div key={p.id} className="flex items-center gap-2.5 px-1 py-1.5 rounded-md hover:bg-surface-hover active:bg-surface-hover transition-colors group/sr">
                          {p.image ? (
                            <img src={p.image} alt="" className="h-8 w-8 rounded-sm ring-1 ring-border/50 shrink-0 object-cover" />
                          ) : (
                            <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-surface-hover ring-1 ring-border/50 shrink-0"><ListMusic className="h-3 w-3 text-muted" /></div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-medium truncate">{p.name}</p>
                            <p className="text-[9px] text-muted-foreground truncate">{p.owner}{p.totalTracks > 0 ? ` · ${p.totalTracks} ${p.totalTracks === 1 ? "track" : "tracks"}` : ""}</p>
                          </div>
                          <button
                            onClick={() => queuePlaylist(p)}
                            disabled={addingCollection === p.id}
                            className="sm:opacity-0 sm:group-hover/sr:opacity-100 text-muted-foreground hover:text-accent transition-all shrink-0 px-2 py-1 rounded text-[9px] font-medium hover:bg-accent/10 disabled:opacity-50 flex items-center gap-1"
                            title="Queue all tracks"
                          >
                            {addingCollection === p.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <><ListPlus className="h-3 w-3" /> Queue</>}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function QueueTab({ yt }: { yt: ReturnType<typeof useYouTubePlayer> }) {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<number | null>(null);

  if (yt.queue.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
        <ListMusic className="h-10 w-10 mb-2 text-muted/20" />
        <p className="text-xs">Queue is empty</p>
        <p className="text-xs mt-1 opacity-60">Search for tracks to add, or queue from any page</p>
      </div>
    );
  }

  const minDrop = yt.queueIndex + 1;

  return (
    <div>
      {yt.queue.length > 1 && (
        <div className="flex justify-end px-3 py-1.5 border-b border-border/30">
          <button onClick={() => yt.clearQueue()} className="text-[9px] text-muted-foreground hover:text-foreground active:text-foreground transition-colors flex items-center gap-0.5">
            <Trash2 className="h-2.5 w-2.5" />
            Clear
          </button>
        </div>
      )}
      {yt.queue.map((item, i) => {
        const isCurrent = i === yt.queueIndex;
        const isPast = i < yt.queueIndex;
        const isFuture = i > yt.queueIndex;
        const canDrag = isFuture;

        return (
          <div
            key={`${item.videoId}-${i}`}
            draggable={canDrag}
            onDragStart={canDrag ? (e) => { setDragIdx(i); e.dataTransfer.effectAllowed = "move"; } : undefined}
            onDragEnd={() => { setDragIdx(null); setDropTarget(null); }}
            onDragOver={isFuture ? (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (i >= minDrop) setDropTarget(i); } : undefined}
            onDragLeave={isFuture ? () => setDropTarget((prev) => prev === i ? null : prev) : undefined}
            onDrop={isFuture && dragIdx !== null && i >= minDrop ? (e) => {
              e.preventDefault();
              if (dragIdx !== i) yt.moveInQueue(dragIdx, i);
              setDragIdx(null);
              setDropTarget(null);
            } : undefined}
            onClick={() => {
              if (isCurrent) {
                yt.playing ? yt.pause() : yt.resume();
              } else {
                yt.playQueue(yt.queue, i);
              }
            }}
            className={`relative flex items-center gap-2 px-3 py-1.5 group/qi cursor-pointer ${isCurrent ? "bg-accent/10" : isPast ? "opacity-50" : "hover:bg-surface-hover active:bg-surface-hover"} ${dragIdx === i ? "opacity-40" : ""} transition-colors`}
          >
            {dropTarget === i && dragIdx !== null && dragIdx !== i && (
              <div className="absolute inset-x-3 top-0 h-0.5 bg-accent rounded-full" />
            )}
            <div className="w-4 text-center shrink-0 relative">
              {canDrag && (
                <GripVertical className="h-3 w-3 text-muted-foreground/50 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 sm:opacity-0 sm:group-hover/qi:opacity-100 transition-opacity cursor-grab" />
              )}
              <span className={`${canDrag ? "sm:group-hover/qi:opacity-0" : ""} transition-opacity`}>
                {isCurrent ? (
                  <span className="inline-flex h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
                ) : (
                  <span className="text-[9px] text-muted-foreground font-mono">{i + 1}</span>
                )}
              </span>
            </div>
            {item.track.image ? (
              <img src={item.track.image} alt="" className="h-8 w-8 rounded-sm ring-1 ring-border/50 shrink-0 object-cover" />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-surface-hover ring-1 ring-border/50 text-muted shrink-0">
                <Music className="h-3 w-3" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className={`text-[11px] font-medium truncate ${isCurrent ? "text-accent" : ""}`}>{item.track.name}</p>
              <p className="text-[9px] text-muted-foreground truncate">{item.track.artistName}</p>
            </div>
            {isFuture && (
              <div className="flex items-center gap-0.5 sm:opacity-0 sm:group-hover/qi:opacity-100 transition-all shrink-0">
                {i !== minDrop && (
                  <button
                    onClick={() => yt.moveInQueue(i, minDrop)}
                    className="text-muted-foreground hover:text-accent active:text-accent transition-colors p-0.5 rounded hover:bg-accent/10 active:bg-accent/10"
                    title="Play next"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                )}
                <button
                  onClick={() => yt.removeFromQueue(i)}
                  className="text-muted-foreground hover:text-foreground active:text-foreground transition-colors p-0.5 rounded hover:bg-surface-hover active:bg-surface-hover"
                  title="Remove"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
