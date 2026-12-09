"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Plus, Music, X, ChevronLeft, Users } from "lucide-react";
import AppShell from "@/components/app-shell";

type SavedPlaylist = { id: string; spotifyId?: string; youtubeId?: string; source?: string; name: string; image?: string; tracks: number; owner: string; ownerId?: string | null };
type SavedItem = { id: string; type: string; entityId: string; name: string; artist?: string; image?: string; slug: string };
type ModalMode = null | "choose" | "import" | "create";
type BoothView = null | "cassettes" | "vinyl" | "records" | "folders";

function extractSpotifyPlaylistId(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/open\.spotify\.com\/playlist\/([a-zA-Z0-9]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9]{22}$/.test(trimmed)) return trimmed;
  return null;
}

function extractYouTubePlaylistId(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[A-Z][A-Za-z0-9_-]{10,}$/.test(trimmed)) return trimmed;
  return null;
}

function detectImportSource(input: string): { source: "spotify" | "youtube" | null; id: string | null } {
  const spotifyId = extractSpotifyPlaylistId(input);
  if (spotifyId) return { source: "spotify", id: spotifyId };
  const youtubeId = extractYouTubePlaylistId(input);
  if (youtubeId) return { source: "youtube", id: youtubeId };
  return { source: null, id: null };
}

function isOwnPlaylist(p: SavedPlaylist, userId: string): boolean {
  if (!p.ownerId) return true;
  return p.ownerId === userId;
}

/* ─── Room Furniture Components ─── */

function CassetteRackFurniture({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group relative w-full cursor-pointer transition-transform duration-300 hover:scale-[1.03] active:scale-[0.98]">
      <div className="relative mx-auto w-[85%] max-w-[200px]">
        <div className="h-3 rounded-t-lg bg-gradient-to-b from-[#2a2a2a] to-[#1c1c1c] ring-1 ring-white/[0.06] shadow-md" />
        {[0, 1, 2].map((row) => (
          <div key={row} className="relative">
            <div className="flex gap-[2px] bg-[#141414] px-1 py-[3px] ring-1 ring-white/[0.04]">
              {[0, 1, 2, 3].map((col) => {
                const idx = row * 4 + col;
                const hasTape = idx < Math.min(count, 12);
                return (
                  <div key={col} className="flex-1 h-6 rounded-[2px] overflow-hidden">
                    {hasTape ? (
                      <div className={`h-full w-full rounded-[2px] ${
                        ["bg-gradient-to-b from-rose-800 to-rose-950",
                         "bg-gradient-to-b from-red-900 to-red-950",
                         "bg-gradient-to-b from-pink-900 to-pink-950",
                         "bg-gradient-to-b from-rose-900 to-rose-950"][col]
                      } ring-1 ring-black/30`}>
                        <div className="h-[60%] mt-[2px] mx-[2px] rounded-sm bg-black/30" />
                      </div>
                    ) : (
                      <div className="h-full w-full bg-[#0a0a0a] rounded-[2px]" />
                    )}
                  </div>
                );
              })}
            </div>
            <div className="h-[3px] bg-gradient-to-b from-[#1c1c1c] to-[#141414]" />
          </div>
        ))}
        <div className="flex justify-between px-3">
          <div className="h-4 w-2 bg-gradient-to-b from-[#1c1c1c] to-[#141414] rounded-b-sm" />
          <div className="h-4 w-2 bg-gradient-to-b from-[#1c1c1c] to-[#141414] rounded-b-sm" />
        </div>
      </div>
      <div className="mt-3 text-center">
        <p className="text-xs font-semibold text-white/70 group-hover:text-white/90 transition-colors">Cassette Rack</p>
        <p className="text-[10px] text-muted/60">{count} {count === 1 ? "tape" : "tapes"}</p>
      </div>
      <div className="absolute -inset-4 rounded-2xl bg-accent/0 group-hover:bg-accent/[0.03] transition-colors pointer-events-none" />
    </button>
  );
}

function VinylBoardFurniture({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group relative w-full cursor-pointer transition-transform duration-300 hover:scale-[1.03] active:scale-[0.98]">
      <div className="relative mx-auto w-[85%] max-w-[200px]">
        <div className="rounded-lg bg-[#111]/60 ring-1 ring-white/[0.06] p-3 min-h-[120px]">
          <div className="absolute inset-0 rounded-lg ring-2 ring-white/[0.04] pointer-events-none" />
          <div className="flex flex-wrap justify-center gap-3 py-1">
            {Array.from({ length: Math.min(count, 6) }).map((_, i) => (
              <div key={i} className="flex flex-col items-center">
                <div className="w-[1px] h-3 bg-white/15" />
                <div className="h-8 w-8 rounded-full bg-[#0a0a0a] ring-1 ring-white/10">
                  <div className="h-full w-full rounded-full flex items-center justify-center">
                    <div className="h-2.5 w-2.5 rounded-full bg-accent/20 ring-1 ring-accent/10" />
                  </div>
                </div>
              </div>
            ))}
            {count === 0 && (
              <div className="py-4 text-white/15">
                <svg className="h-8 w-8 mx-auto" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                  <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="3" />
                </svg>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="mt-3 text-center">
        <p className="text-xs font-semibold text-white/70 group-hover:text-white/90 transition-colors">The Board</p>
        <p className="text-[10px] text-muted/60">{count} {count === 1 ? "record" : "records"}</p>
      </div>
      <div className="absolute -inset-4 rounded-2xl bg-accent/0 group-hover:bg-accent/[0.03] transition-colors pointer-events-none" />
    </button>
  );
}

function RecordShelfFurniture({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group relative w-full cursor-pointer transition-transform duration-300 hover:scale-[1.03] active:scale-[0.98]">
      <div className="relative mx-auto w-[85%] max-w-[200px]">
        <div className="h-3 rounded-t-lg bg-gradient-to-b from-[#2a2a2a] to-[#1c1c1c] ring-1 ring-white/[0.06] shadow-md" />
        {[0, 1].map((row) => (
          <div key={row} className="relative">
            <div className="flex items-end gap-[1px] bg-[#141414] px-1 py-1 h-14 ring-1 ring-white/[0.04]">
              {Array.from({ length: 8 }).map((_, col) => {
                const idx = row * 8 + col;
                const hasSleeve = idx < Math.min(count, 16);
                return (
                  <div key={col} className="flex-1 h-full flex items-end">
                    {hasSleeve ? (
                      <div className={`w-full rounded-t-[1px] ${
                        ["h-[90%] bg-rose-950/80",
                         "h-[85%] bg-red-950/80",
                         "h-[92%] bg-pink-950/80",
                         "h-[88%] bg-neutral-800/80",
                         "h-[90%] bg-rose-900/60",
                         "h-[86%] bg-neutral-700/60",
                         "h-[91%] bg-red-900/60",
                         "h-[87%] bg-pink-900/60"][col]
                      } ring-1 ring-black/30`} />
                    ) : (
                      <div className="w-full h-[70%] bg-[#0a0a0a] rounded-t-[1px]" />
                    )}
                  </div>
                );
              })}
            </div>
            <div className="h-[3px] bg-gradient-to-b from-[#1c1c1c] to-[#141414]" />
          </div>
        ))}
        <div className="flex justify-between px-3">
          <div className="h-3 w-2 bg-gradient-to-b from-[#1c1c1c] to-[#141414] rounded-b-sm" />
          <div className="h-3 w-2 bg-gradient-to-b from-[#1c1c1c] to-[#141414] rounded-b-sm" />
        </div>
      </div>
      <div className="mt-3 text-center">
        <p className="text-xs font-semibold text-white/70 group-hover:text-white/90 transition-colors">Vinyl Rack</p>
        <p className="text-[10px] text-muted/60">{count} {count === 1 ? "sleeve" : "sleeves"}</p>
      </div>
      <div className="absolute -inset-4 rounded-2xl bg-accent/0 group-hover:bg-accent/[0.03] transition-colors pointer-events-none" />
    </button>
  );
}

function FileCabinetFurniture({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group relative w-full cursor-pointer transition-transform duration-300 hover:scale-[1.03] active:scale-[0.98]">
      <div className="relative mx-auto w-[70%] max-w-[160px]">
        <div className="rounded-lg bg-gradient-to-b from-[#1c1c1c] to-[#111] ring-1 ring-white/[0.06] shadow-md overflow-hidden">
          {[0, 1, 2].map((row) => {
            const hasFiles = row * 3 < count;
            return (
              <div key={row} className="relative mx-1 my-1">
                <div className={`h-8 rounded-sm ${hasFiles ? "bg-[#1a1a1a]" : "bg-[#111]"} ring-1 ring-white/[0.04] flex items-center justify-center`}>
                  <div className="h-[3px] w-6 rounded-full bg-white/10" />
                  {hasFiles && (
                    <div className="absolute top-0 left-2 right-2 flex gap-1">
                      {Array.from({ length: Math.min(3, Math.max(0, count - row * 3)) }).map((_, i) => (
                        <div key={i} className={`h-1.5 flex-1 rounded-t-sm ${
                          ["bg-rose-800/50", "bg-red-800/50", "bg-pink-800/50"][i]
                        }`} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-3 text-center">
        <p className="text-xs font-semibold text-white/70 group-hover:text-white/90 transition-colors">The Files</p>
        <p className="text-[10px] text-muted/60">{count} {count === 1 ? "artist" : "artists"}</p>
      </div>
      <div className="absolute -inset-4 rounded-2xl bg-accent/0 group-hover:bg-accent/[0.03] transition-colors pointer-events-none" />
    </button>
  );
}

/* ─── Overlay Panel for items ─── */

function OverlayPanel({ title, subtitle, onClose, children, action }: {
  title: string; subtitle: string; onClose: () => void; children: React.ReactNode; action?: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
      <div
        className="relative z-50 w-full max-w-3xl max-h-[80vh] mx-4 rounded-2xl bg-surface ring-1 ring-border shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between bg-surface/95 backdrop-blur-md border-b border-border px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-white/90">{title}</h3>
            <p className="text-[10px] text-muted/60 uppercase tracking-widest">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            {action}
            <button onClick={onClose} className="rounded-full p-1.5 text-muted/60 hover:text-white hover:bg-surface-hover transition-colors">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto p-5" style={{ maxHeight: "calc(80vh - 72px)" }}>
          {children}
        </div>
      </div>
    </div>
  );
}

/* ─── Item Cards for Overlays ─── */

function PlaylistCard({ p, onRemove, isMine }: { p: SavedPlaylist; onRemove: (id: string) => void; isMine: boolean }) {
  const href = p.youtubeId ? `/playlist/${p.id}?source=youtube` :
    p.spotifyId && !p.spotifyId.startsWith("local_") ? `/playlist/${p.spotifyId}` :
    `/playlist/${p.id}?source=${p.source || "custom"}`;

  return (
    <div className="group relative">
      <Link href={href}>
        <div className="flex items-center gap-3 rounded-xl p-3 transition-all hover:bg-surface-hover ring-1 ring-transparent hover:ring-border">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-surface ring-1 ring-border">
            {p.image ? (
              <img src={p.image} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted/40">
                <Music className="h-5 w-5" />
              </div>
            )}
            {(p.source === "spotify" || p.spotifyId) && (
              <div className="absolute bottom-0.5 right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#1DB954]">
                <svg className="h-2 w-2" viewBox="0 0 24 24" fill="white"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>
              </div>
            )}
            {(p.source === "youtube" || p.youtubeId) && (
              <div className="absolute bottom-0.5 right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#FF0000]">
                <svg className="h-2 w-2" viewBox="0 0 24 24" fill="white"><path d="M10 15l5.19-3L10 9v6m11.56-7.83c.13.47.22 1.1.28 1.9.07.8.1 1.49.1 2.09L22 12c0 2.19-.16 3.8-.44 4.83-.25.9-.83 1.48-1.73 1.73-.47.13-1.33.22-2.65.28-1.3.07-2.49.1-3.59.1L12 19c-4.19 0-6.8-.16-7.83-.44-.9-.25-1.48-.83-1.73-1.73-.13-.47-.22-1.1-.28-1.9-.07-.8-.1-1.49-.1-2.09L2 12c0-2.19.16-3.8.44-4.83.25-.9.83-1.48 1.73-1.73.47-.13 1.33-.22 2.65-.28 1.3-.07 2.49-.1 3.59-.1L12 5c4.19 0 6.8.16 7.83.44.9.25 1.48.83 1.73 1.73z"/></svg>
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white/90">{p.name}</p>
            <p className="truncate text-xs text-muted/60">
              {isMine ? (p.source === "custom" ? "Custom mix" : p.owner) : `by ${p.owner}`}
              {" · "}{p.tracks} tracks
            </p>
          </div>
          {!isMine && (
            <div className="flex items-center gap-1 rounded-full bg-purple-500/20 px-2 py-0.5 text-[10px] font-medium text-purple-300/80">
              <Users className="h-2.5 w-2.5" />
              Saved
            </div>
          )}
        </div>
      </Link>
      <button
        onClick={() => onRemove(p.id)}
        className="absolute top-2 right-2 rounded-full bg-black/70 backdrop-blur-sm p-1 text-white/60 opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive hover:text-white"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

function TrackCard({ item, onRemove }: { item: SavedItem; onRemove: (item: SavedItem) => void }) {
  return (
    <div className="group relative">
      <Link href={`/track/${item.slug}?track=${encodeURIComponent(item.name)}&artist=${encodeURIComponent(item.artist ?? "")}`}>
        <div className="flex items-center gap-3 rounded-xl p-3 transition-all hover:bg-surface-hover ring-1 ring-transparent hover:ring-border">
          <div className="relative h-12 w-12 shrink-0 rounded-full bg-[#111] ring-1 ring-white/10 overflow-hidden">
            {item.image ? (
              <img src={item.image} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Music className="h-4 w-4 text-white/40" />
              </div>
            )}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-1.5 w-1.5 rounded-full bg-black/60 ring-1 ring-white/10" />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white/90">{item.name}</p>
            {item.artist && <p className="truncate text-xs text-muted/60">{item.artist}</p>}
          </div>
        </div>
      </Link>
      <button
        onClick={() => onRemove(item)}
        className="absolute top-2 right-2 rounded-full bg-black/70 backdrop-blur-sm p-1 text-white/60 opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive hover:text-white"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

function AlbumCard({ item, onRemove }: { item: SavedItem; onRemove: (item: SavedItem) => void }) {
  return (
    <div className="group relative">
      <Link href={`/album/${item.slug}?album=${encodeURIComponent(item.name)}&artist=${encodeURIComponent(item.artist ?? "")}`}>
        <div className="rounded-xl overflow-hidden ring-1 ring-border transition-all hover:ring-accent/30 hover:shadow-lg hover:shadow-accent/5 hover:-translate-y-0.5">
          <div className="aspect-square bg-surface overflow-hidden">
            {item.image ? (
              <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted/20">
                <svg className="h-10 w-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="3" /></svg>
              </div>
            )}
          </div>
          <div className="bg-surface px-3 py-2.5 border-t border-border">
            <p className="truncate text-xs font-medium text-white/80">{item.name}</p>
            {item.artist && <p className="truncate text-[10px] text-muted/60">{item.artist}</p>}
          </div>
        </div>
      </Link>
      <button
        onClick={() => onRemove(item)}
        className="absolute top-1 right-1 z-20 rounded-full bg-black/70 backdrop-blur-sm p-1 text-white/60 opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive hover:text-white"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

function ArtistCard({ item, onRemove }: { item: SavedItem; onRemove: (item: SavedItem) => void }) {
  return (
    <div className="group relative">
      <Link href={`/artist/${item.slug}?name=${encodeURIComponent(item.name)}`}>
        <div className="rounded-xl overflow-hidden ring-1 ring-border transition-all hover:ring-accent/30 hover:shadow-lg hover:shadow-accent/5 hover:-translate-y-0.5">
          <div className="aspect-square bg-surface overflow-hidden">
            {item.image ? (
              <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted/20">
                <svg className="h-10 w-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 4h5l2 2h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" /></svg>
              </div>
            )}
          </div>
          <div className="bg-surface px-3 py-2.5 border-t border-border">
            <p className="truncate text-xs font-semibold uppercase tracking-wider text-white/80">{item.name}</p>
            <p className="text-[9px] text-muted/40 uppercase tracking-widest mt-0.5">Artist</p>
          </div>
        </div>
      </Link>
      <button
        onClick={() => onRemove(item)}
        className="absolute top-1 right-1 z-20 rounded-full bg-black/70 backdrop-blur-sm p-1 text-white/60 opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive hover:text-white"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

/* ─── Main Page ─── */

export default function LibraryPage() {
  const { data: session } = useSession();
  const [playlists, setPlaylists] = useState<SavedPlaylist[]>([]);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<ModalMode>(null);
  const [activeView, setActiveView] = useState<BoothView>(null);

  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const [createName, setCreateName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/library", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/library/saved", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([libData, savedData]) => {
        setPlaylists(libData.playlists ?? []);
        setSavedItems(savedData.items ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const userId = session?.user?.id ?? "";
  const allPlaylists = [...playlists.filter((p) => isOwnPlaylist(p, userId)), ...playlists.filter((p) => !isOwnPlaylist(p, userId))];
  const savedTracks = savedItems.filter((i) => i.type === "track");
  const savedArtists = savedItems.filter((i) => i.type === "artist");
  const savedAlbums = savedItems.filter((i) => i.type === "album");

  const handleRemoveSaved = async (item: SavedItem) => {
    setSavedItems((prev) => prev.filter((i) => i.id !== item.id));
    await fetch("/api/library/saved", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: item.type, entityId: item.entityId }),
    });
  };

  const closeModal = () => {
    setModal(null);
    setImportUrl("");
    setImportError(null);
    setCreateName("");
    setCreateError(null);
  };

  const handleImport = async () => {
    setImportError(null);
    const { source: importSource, id } = detectImportSource(importUrl);
    if (!importSource || !id) {
      setImportError("Paste a Spotify or YouTube Music playlist URL");
      return;
    }
    if (importSource === "spotify" && playlists.some((p) => p.spotifyId === id)) {
      setImportError("Already in your library");
      return;
    }
    if (importSource === "youtube" && playlists.some((p) => p.youtubeId === id)) {
      setImportError("Already in your library");
      return;
    }
    setImporting(true);
    try {
      const apiUrl = importSource === "youtube"
        ? `/api/youtube/playlists/${id}`
        : `/api/spotify/playlists/${id}`;
      const res = await fetch(apiUrl);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (importSource === "youtube" && res.status === 403) {
          setImportError("Sign out and back in to grant YouTube access.");
        } else {
          setImportError(err.error || "Could not find that playlist. Make sure it's public.");
        }
        return;
      }
      const data = await res.json();
      const pl = data.playlist;
      if (!pl) {
        setImportError("Could not find that playlist.");
        return;
      }

      const libraryPayload = importSource === "youtube"
        ? { playlists: [{ youtubeId: pl.id, name: pl.name, image: pl.image, tracks: data.total ?? 0, owner: pl.owner }] }
        : { playlists: [{ spotifyId: pl.id, name: pl.name, image: pl.image, tracks: data.total ?? 0, owner: pl.owner }] };

      await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(libraryPayload),
      });

      const newPlaylist: SavedPlaylist = {
        id: pl.id,
        ...(importSource === "youtube" ? { youtubeId: pl.id } : { spotifyId: pl.id }),
        source: importSource,
        name: pl.name,
        image: pl.image,
        tracks: data.total ?? 0,
        owner: pl.owner,
      };
      setPlaylists([newPlaylist, ...playlists]);
      closeModal();
    } catch {
      setImportError("Something went wrong. Try again.");
    } finally {
      setImporting(false);
    }
  };

  const handleCreate = async () => {
    setCreateError(null);
    const name = createName.trim();
    if (!name) {
      setCreateError("Give your playlist a name");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      const created = data.playlist;
      if (created) {
        setPlaylists([{ id: created.id, source: "custom", name, tracks: 0, owner: "you" }, ...playlists]);
      }
      closeModal();
    } catch {
      setCreateError("Something went wrong. Try again.");
    } finally {
      setCreating(false);
    }
  };

  const handleRemove = async (id: string) => {
    setPlaylists(playlists.filter((p) => p.id !== id));
    await fetch("/api/library", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
  };

  return (
    <AppShell>
      <div className="min-h-screen bg-background overflow-hidden">
        {/* ═══ THE ROOM ═══ */}
        <div className="relative w-full" style={{ minHeight: "calc(100vh - 64px)" }}>
          {/* Back wall */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#0e0e0e] via-[#0a0a0a] to-black">
            <div className="absolute inset-0 opacity-[0.02]" style={{ backgroundImage: "repeating-linear-gradient(90deg, #fff 0px, transparent 1px, transparent 60px)", backgroundSize: "60px 100%" }} />
          </div>

          {/* Floor */}
          <div className="absolute bottom-0 left-0 right-0 h-[35%]" style={{ background: "linear-gradient(180deg, #000 0%, #0a0a0a 20%, #111 100%)", transform: "perspective(600px) rotateX(2deg)", transformOrigin: "bottom center" }}>
            <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: "repeating-linear-gradient(90deg, #fff 0px, transparent 1px, transparent 120px)", backgroundSize: "120px 100%" }} />
          </div>

          {/* Accent light glow from above */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-[radial-gradient(ellipse_at_top,rgba(225,29,72,0.06),transparent_70%)]" />

          {/* Room header */}
          <div className="relative z-10 pt-8 pb-4 text-center">
            <div className="mx-auto mb-5 flex flex-col items-center">
              <div className="h-6 w-[1px] bg-white/10" />
              <div className="h-3 w-10 rounded-b-full bg-gradient-to-b from-white/10 to-white/5 ring-1 ring-white/[0.06]" />
              <div className="mt-1 h-2 w-6 rounded-full bg-accent/10 blur-sm" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white/85">The Booth</h1>
            <p className="mt-1 text-[11px] text-muted/40 uppercase tracking-[0.25em]">Click on anything to explore</p>
          </div>

          {/* ── The 4 furniture items ── */}
          {loading ? (
            <div className="relative z-10 flex justify-center py-20">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-border border-t-accent" />
            </div>
          ) : (
            <div className="relative z-10 grid grid-cols-2 gap-6 px-6 sm:px-12 md:px-20 lg:px-32 py-8 max-w-4xl mx-auto" style={{ marginTop: "2vh" }}>
              <div className="flex items-end justify-center pb-4">
                <CassetteRackFurniture count={allPlaylists.length} onClick={() => setActiveView("cassettes")} />
              </div>
              <div className="flex items-start justify-center pt-2">
                <VinylBoardFurniture count={savedTracks.length} onClick={() => setActiveView("vinyl")} />
              </div>
              <div className="flex items-start justify-center">
                <RecordShelfFurniture count={savedAlbums.length} onClick={() => setActiveView("records")} />
              </div>
              <div className="flex items-start justify-center pt-2">
                <FileCabinetFurniture count={savedArtists.length} onClick={() => setActiveView("folders")} />
              </div>
            </div>
          )}

          {/* Floor rug */}
          <div className="relative z-[1] mx-auto mt-4 w-[60%] max-w-[400px] h-4 rounded-[50%] bg-gradient-to-r from-transparent via-accent/[0.04] to-transparent" />
        </div>
      </div>

      {/* ═══ OVERLAY PANELS ═══ */}

      {activeView === "cassettes" && (
        <OverlayPanel
          title="Cassette Rack"
          subtitle={`${allPlaylists.length} playlists & mixes`}
          onClose={() => setActiveView(null)}
          action={
            <button
              onClick={() => { setActiveView(null); setModal("choose"); }}
              className="flex items-center gap-1.5 rounded-lg bg-accent/10 px-3 py-1.5 text-[11px] font-medium text-accent ring-1 ring-accent/20 transition-all hover:bg-accent/20"
            >
              <Plus className="h-3 w-3" />
              Add Tape
            </button>
          }
        >
          {allPlaylists.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-muted/30">
              <Music className="h-12 w-12" />
              <p className="mt-3 text-xs font-medium text-muted/40">No tapes yet</p>
              <p className="mt-1 text-[10px] text-muted/20">Add a playlist to start your collection</p>
            </div>
          ) : (
            <div className="space-y-1">
              {allPlaylists.map((p) => (
                <PlaylistCard key={p.id} p={p} onRemove={handleRemove} isMine={isOwnPlaylist(p, userId)} />
              ))}
            </div>
          )}
        </OverlayPanel>
      )}

      {activeView === "vinyl" && (
        <OverlayPanel
          title="The Board"
          subtitle={`${savedTracks.length} hanging records`}
          onClose={() => setActiveView(null)}
        >
          {savedTracks.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-muted/30">
              <Music className="h-12 w-12" />
              <p className="mt-3 text-xs font-medium text-muted/40">No records hanging</p>
              <p className="mt-1 text-[10px] text-muted/20">Save tracks to pin them to your board</p>
            </div>
          ) : (
            <div className="space-y-1">
              {savedTracks.map((item) => (
                <TrackCard key={item.id} item={item} onRemove={handleRemoveSaved} />
              ))}
            </div>
          )}
        </OverlayPanel>
      )}

      {activeView === "records" && (
        <OverlayPanel
          title="Vinyl Rack"
          subtitle={`${savedAlbums.length} saved releases`}
          onClose={() => setActiveView(null)}
        >
          {savedAlbums.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-muted/30">
              <Music className="h-12 w-12" />
              <p className="mt-3 text-xs font-medium text-muted/40">Rack is empty</p>
              <p className="mt-1 text-[10px] text-muted/20">Save albums to fill your vinyl rack</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {savedAlbums.map((item) => (
                <AlbumCard key={item.id} item={item} onRemove={handleRemoveSaved} />
              ))}
            </div>
          )}
        </OverlayPanel>
      )}

      {activeView === "folders" && (
        <OverlayPanel
          title="The Files"
          subtitle={`${savedArtists.length} artist folders`}
          onClose={() => setActiveView(null)}
        >
          {savedArtists.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-muted/30">
              <Music className="h-12 w-12" />
              <p className="mt-3 text-xs font-medium text-muted/40">No files yet</p>
              <p className="mt-1 text-[10px] text-muted/20">Save artists to build your collection</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {savedArtists.map((item) => (
                <ArtistCard key={item.id} item={item} onRemove={handleRemoveSaved} />
              ))}
            </div>
          )}
        </OverlayPanel>
      )}

      {/* ═══ MODALS ═══ */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md" onClick={closeModal}>
          <div className="w-full max-w-sm mx-4 rounded-2xl ring-1 ring-border bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>

            {modal === "choose" && (
              <>
                <h3 className="text-base font-semibold mb-5 text-white/90">Add to Collection</h3>
                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => setModal("create")}
                    className="flex items-center gap-3 rounded-xl ring-1 ring-border p-4 text-left transition-all hover:bg-surface-hover hover:ring-accent/20"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                      <Plus className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white/90">Record a new tape</p>
                      <p className="text-xs text-muted/60">Start an empty playlist</p>
                    </div>
                  </button>
                  <button
                    onClick={() => setModal("import")}
                    className="flex items-center gap-3 rounded-xl ring-1 ring-border p-4 text-left transition-all hover:bg-surface-hover hover:ring-accent/20"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                      <Music className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white/90">Import a tape</p>
                      <p className="text-xs text-muted/60">From Spotify or YouTube Music</p>
                    </div>
                  </button>
                </div>
                <button onClick={closeModal} className="mt-5 w-full rounded-lg ring-1 ring-border py-2.5 text-sm text-muted/60 transition-colors hover:bg-surface-hover hover:text-white/80">
                  Cancel
                </button>
              </>
            )}

            {modal === "import" && (
              <>
                <div className="flex items-center gap-2.5 mb-5">
                  <button onClick={() => setModal("choose")} className="text-muted/60 hover:text-white transition-colors p-0.5">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <h3 className="text-base font-semibold text-white/90">Import a tape</h3>
                </div>
                <input
                  type="text"
                  placeholder="Spotify or YouTube Music playlist URL..."
                  value={importUrl}
                  onChange={(e) => { setImportUrl(e.target.value); setImportError(null); }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleImport(); }}
                  autoFocus
                  className="w-full rounded-lg ring-1 ring-border bg-background py-2.5 px-3.5 text-sm text-white placeholder:text-muted/30 outline-none transition-all focus:ring-accent/50"
                />
                {importError && <p className="mt-2 text-xs text-red-400">{importError}</p>}
                <div className="mt-5 flex gap-2.5">
                  <button onClick={closeModal} className="flex-1 rounded-lg ring-1 ring-border py-2.5 text-sm text-muted/60 transition-colors hover:bg-surface-hover hover:text-white/80">
                    Cancel
                  </button>
                  <button
                    onClick={handleImport}
                    disabled={importing || !importUrl.trim()}
                    className="flex-1 rounded-lg bg-accent py-2.5 text-sm font-medium text-white transition-all hover:bg-accent-hover disabled:opacity-50 active:scale-[0.98]"
                  >
                    {importing ? "Importing..." : "Import"}
                  </button>
                </div>
              </>
            )}

            {modal === "create" && (
              <>
                <div className="flex items-center gap-2.5 mb-5">
                  <button onClick={() => setModal("choose")} className="text-muted/60 hover:text-white transition-colors p-0.5">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <h3 className="text-base font-semibold text-white/90">Record a new tape</h3>
                </div>
                <input
                  type="text"
                  placeholder="Tape name"
                  value={createName}
                  onChange={(e) => { setCreateName(e.target.value); setCreateError(null); }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); }}
                  autoFocus
                  className="w-full rounded-lg ring-1 ring-border bg-background py-2.5 px-3.5 text-sm text-white placeholder:text-muted/30 outline-none transition-all focus:ring-accent/50"
                />
                {createError && <p className="mt-2 text-xs text-red-400">{createError}</p>}
                <div className="mt-5 flex gap-2.5">
                  <button onClick={closeModal} className="flex-1 rounded-lg ring-1 ring-border py-2.5 text-sm text-muted/60 transition-colors hover:bg-surface-hover hover:text-white/80">
                    Cancel
                  </button>
                  <button
                    onClick={handleCreate}
                    disabled={creating || !createName.trim()}
                    className="flex-1 rounded-lg bg-accent py-2.5 text-sm font-medium text-white transition-all hover:bg-accent-hover disabled:opacity-50 active:scale-[0.98]"
                  >
                    {creating ? "Recording..." : "Record"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
