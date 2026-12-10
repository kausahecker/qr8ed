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

/* ─── Wood & Cabinet Styling Constants ─── */

const WOOD_SHELF = "bg-gradient-to-br from-[#7A5C1A] via-[#6B4F12] to-[#5A3E0E]";
const COMPARTMENT_BG = "bg-gradient-to-b from-[#1a1208] via-[#1f150a] to-[#15100a]";
const COMPARTMENT_SHADOW = "shadow-[inset_0_4px_12px_rgba(0,0,0,0.7),inset_0_1px_3px_rgba(0,0,0,0.5)]";

/* ─── Cabinet Compartment Components ─── */

function CassetteCompartment({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group relative w-full h-full cursor-pointer">
      <div className={`absolute inset-0 ${COMPARTMENT_BG} ${COMPARTMENT_SHADOW} flex flex-col items-center justify-center gap-2 p-4 transition-all duration-300`}>
        {/* Warm spotlight */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-[40%] bg-[radial-gradient(ellipse_at_top,rgba(255,200,100,0.06),transparent_70%)] pointer-events-none" />

        {/* Cassette tapes stacked */}
        <div className="relative flex flex-col gap-1.5 w-full max-w-[140px]">
          {[0, 1, 2].map((row) => {
            const hasTape = row < Math.min(Math.ceil(count / 4), 3);
            return (
              <div key={row} className={`h-7 rounded-sm transition-all duration-300 ${
                hasTape
                  ? `${["bg-gradient-to-r from-[#8B2252] via-[#A0325F] to-[#8B2252]",
                       "bg-gradient-to-r from-[#6B3A2E] via-[#8B4F3E] to-[#6B3A2E]",
                       "bg-gradient-to-r from-[#2E4B6B] via-[#3E5F8B] to-[#2E4B6B]"][row]} ring-1 ring-black/40`
                  : "bg-[#0d0a06]/60"
              }`}>
                {hasTape && (
                  <div className="flex items-center justify-center h-full gap-2 px-2">
                    <div className="h-3.5 w-3.5 rounded-full bg-black/50 ring-1 ring-white/5" />
                    <div className="flex-1 h-2 bg-black/30 rounded-sm" />
                    <div className="h-3.5 w-3.5 rounded-full bg-black/50 ring-1 ring-white/5" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Label */}
        <div className="mt-auto pt-1">
          <p className="text-[11px] font-medium text-[#C4A45A]/80 group-hover:text-[#C4A45A] transition-colors tracking-wide">Playlists</p>
          <p className="text-[9px] text-[#C4A45A]/40 text-center">{count}</p>
        </div>
      </div>
      <div className="absolute inset-0 bg-[#C4A45A]/0 group-hover:bg-[#C4A45A]/[0.03] transition-colors pointer-events-none" />
    </button>
  );
}

function VinylCompartment({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group relative w-full h-full cursor-pointer">
      <div className={`absolute inset-0 ${COMPARTMENT_BG} ${COMPARTMENT_SHADOW} flex flex-col items-center justify-center gap-2 p-4 transition-all duration-300`}>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-[40%] bg-[radial-gradient(ellipse_at_top,rgba(255,200,100,0.06),transparent_70%)] pointer-events-none" />

        {/* Vinyl records hanging on wall pegs */}
        <div className="flex gap-3 items-end">
          {Array.from({ length: Math.min(count, 3) }).map((_, i) => (
            <div key={i} className="flex flex-col items-center">
              <div className="w-[1px] h-2 bg-[#C4A45A]/20" />
              <div className={`${[
                "h-10 w-10", "h-12 w-12", "h-9 w-9"
              ][i]} rounded-full ring-1 ring-white/5`}
                style={{
                  background: `radial-gradient(circle at center, #0a0a0a 20%, ${
                    ["#1a0a0a", "#0a0a1a", "#0a1a0a"][i]
                  } 50%, #111 100%)`,
                }}
              >
                <div className="h-full w-full rounded-full flex items-center justify-center">
                  <div className="h-2 w-2 rounded-full bg-[#C4A45A]/15 ring-1 ring-[#C4A45A]/10" />
                </div>
              </div>
            </div>
          ))}
          {count === 0 && (
            <div className="text-[#C4A45A]/10">
              <svg className="h-12 w-12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="0.5">
                <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="3" />
              </svg>
            </div>
          )}
        </div>

        <div className="mt-auto pt-1">
          <p className="text-[11px] font-medium text-[#C4A45A]/80 group-hover:text-[#C4A45A] transition-colors tracking-wide">Tracks</p>
          <p className="text-[9px] text-[#C4A45A]/40 text-center">{count}</p>
        </div>
      </div>
      <div className="absolute inset-0 bg-[#C4A45A]/0 group-hover:bg-[#C4A45A]/[0.03] transition-colors pointer-events-none" />
    </button>
  );
}

function AlbumCompartment({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group relative w-full h-full cursor-pointer">
      <div className={`absolute inset-0 ${COMPARTMENT_BG} ${COMPARTMENT_SHADOW} flex flex-col items-center justify-center gap-2 p-4 transition-all duration-300`}>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-[40%] bg-[radial-gradient(ellipse_at_top,rgba(255,200,100,0.06),transparent_70%)] pointer-events-none" />

        {/* Album sleeves standing upright like books on a shelf */}
        <div className="flex items-end gap-[3px] h-16">
          {Array.from({ length: Math.min(count, 7) }).map((_, i) => (
            <div
              key={i}
              className={`rounded-t-[1px] ring-1 ring-black/30 w-4 ${
                ["h-14 bg-gradient-to-b from-[#8B2252]/60 to-[#5A1535]/80",
                 "h-12 bg-gradient-to-b from-[#6B3A2E]/60 to-[#4A2A1E]/80",
                 "h-[52px] bg-gradient-to-b from-[#2E4B6B]/60 to-[#1E3550]/80",
                 "h-[50px] bg-gradient-to-b from-[#4B6B2E]/60 to-[#354F1E]/80",
                 "h-[54px] bg-gradient-to-b from-[#6B2E6B]/60 to-[#4A1E4A]/80",
                 "h-[48px] bg-gradient-to-b from-[#2E6B6B]/60 to-[#1E4F4F]/80",
                 "h-[53px] bg-gradient-to-b from-[#6B6B2E]/60 to-[#4F4F1E]/80"][i]
              }`}
            />
          ))}
          {count === 0 && (
            <div className="text-[#C4A45A]/10 pb-2">
              <svg className="h-10 w-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="0.5">
                <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="3" />
              </svg>
            </div>
          )}
        </div>
        {/* Shelf board */}
        <div className="w-full h-1.5 bg-gradient-to-b from-[#5A3E0E]/40 to-[#3A280A]/60 rounded-sm shadow-[0_2px_4px_rgba(0,0,0,0.5)]" />

        <div className="mt-auto">
          <p className="text-[11px] font-medium text-[#C4A45A]/80 group-hover:text-[#C4A45A] transition-colors tracking-wide">Albums</p>
          <p className="text-[9px] text-[#C4A45A]/40 text-center">{count}</p>
        </div>
      </div>
      <div className="absolute inset-0 bg-[#C4A45A]/0 group-hover:bg-[#C4A45A]/[0.03] transition-colors pointer-events-none" />
    </button>
  );
}

function ArtistCompartment({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group relative w-full h-full cursor-pointer">
      <div className={`absolute inset-0 ${COMPARTMENT_BG} ${COMPARTMENT_SHADOW} flex flex-col items-center justify-center gap-2 p-4 transition-all duration-300`}>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-[40%] bg-[radial-gradient(ellipse_at_top,rgba(255,200,100,0.06),transparent_70%)] pointer-events-none" />

        {/* File folders in a drawer */}
        <div className="w-full max-w-[120px]">
          <div className="rounded-sm bg-[#0d0a06]/80 ring-1 ring-[#C4A45A]/5 p-1.5 space-y-1">
            {[0, 1, 2].map((row) => {
              const hasFile = row < Math.min(Math.ceil(count / 2), 3);
              return (
                <div key={row} className={`h-5 rounded-[2px] flex items-center px-1.5 ${
                  hasFile
                    ? `${["bg-[#8B7430]/20", "bg-[#7A6428]/20", "bg-[#6B5820]/20"][row]} ring-1 ring-[#C4A45A]/10`
                    : "bg-[#0a0806]/40"
                }`}>
                  {hasFile && (
                    <>
                      <div className="h-[3px] w-5 rounded-full bg-[#C4A45A]/15" />
                      <div className="ml-auto h-1 w-1 rounded-full bg-[#C4A45A]/10" />
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-auto pt-1">
          <p className="text-[11px] font-medium text-[#C4A45A]/80 group-hover:text-[#C4A45A] transition-colors tracking-wide">Artists</p>
          <p className="text-[9px] text-[#C4A45A]/40 text-center">{count}</p>
        </div>
      </div>
      <div className="absolute inset-0 bg-[#C4A45A]/0 group-hover:bg-[#C4A45A]/[0.03] transition-colors pointer-events-none" />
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
      <div className="min-h-screen overflow-hidden" style={{ background: "linear-gradient(180deg, #2a3a20 0%, #1e2a16 40%, #151f10 100%)" }}>
        {/* Felt texture overlay */}
        <div className="fixed inset-0 pointer-events-none opacity-[0.06]" style={{ backgroundImage: "repeating-linear-gradient(45deg, rgba(255,255,255,0.02) 0px, transparent 1px, transparent 3px, rgba(255,255,255,0.01) 4px)" }} />

        {/* Warm overhead light */}
        <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] pointer-events-none" style={{ background: "radial-gradient(ellipse at top, rgba(200, 160, 80, 0.08), transparent 70%)" }} />

        {/* Cabinet header */}
        <div className="relative z-10 pt-10 pb-2 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-[#C4A45A]/90" style={{ textShadow: "0 1px 3px rgba(0,0,0,0.5)" }}>
            The Collection
          </h1>
          <p className="mt-1 text-[11px] text-[#C4A45A]/30 uppercase tracking-[0.3em]">tap a compartment to browse</p>
        </div>

        {/* ═══ THE CABINET ═══ */}
        <div className="relative z-10 flex justify-center px-4 py-6">
          {loading ? (
            <div className="flex justify-center py-32">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#C4A45A]/20 border-t-[#C4A45A]/60" />
            </div>
          ) : (
            <div
              className="relative w-full max-w-2xl"
              style={{
                filter: "drop-shadow(0 20px 60px rgba(0,0,0,0.6)) drop-shadow(0 4px 12px rgba(0,0,0,0.4))",
              }}
            >
              {/* Outer wood frame */}
              <div
                className="relative rounded-lg overflow-hidden"
                style={{
                  background: "linear-gradient(180deg, #8B6914 0%, #7A5C10 10%, #6B4F12 50%, #5A3E0E 90%, #4A300A 100%)",
                  padding: "14px",
                  boxShadow: "inset 0 1px 0 rgba(255,220,130,0.15), inset 0 -2px 0 rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.4)",
                }}
              >
                {/* Wood grain texture */}
                <div className="absolute inset-0 opacity-[0.08] pointer-events-none" style={{
                  backgroundImage: "repeating-linear-gradient(90deg, transparent, transparent 8px, rgba(0,0,0,0.1) 8px, rgba(0,0,0,0.1) 9px, transparent 9px, transparent 20px)",
                }} />
                {/* Top edge highlight */}
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#C4A45A]/20 to-transparent" />

                {/* 2×2 compartment grid */}
                <div className="relative grid grid-cols-2 gap-[12px]">
                  {/* Horizontal divider (center) */}
                  <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[12px] -mx-[14px] px-[14px] z-10 pointer-events-none">
                    <div className={`h-full w-full ${WOOD_SHELF} rounded-none`} style={{
                      boxShadow: "0 2px 6px rgba(0,0,0,0.5), 0 -1px 0 rgba(255,220,130,0.1), inset 0 1px 0 rgba(255,220,130,0.08)",
                    }}>
                      <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(0,0,0,0.15) 3px, rgba(0,0,0,0.15) 4px)" }} />
                    </div>
                  </div>

                  {/* Vertical divider (center) */}
                  <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[12px] -my-[14px] py-[14px] z-10 pointer-events-none">
                    <div className={`h-full w-full ${WOOD_SHELF}`} style={{
                      boxShadow: "2px 0 6px rgba(0,0,0,0.5), -1px 0 0 rgba(255,220,130,0.1), inset 1px 0 0 rgba(255,220,130,0.08)",
                    }}>
                      <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: "repeating-linear-gradient(90deg, transparent, transparent 3px, rgba(0,0,0,0.15) 3px, rgba(0,0,0,0.15) 4px)" }} />
                    </div>
                  </div>

                  {/* Top-left: Playlists */}
                  <div className="relative aspect-square rounded-sm overflow-hidden">
                    <CassetteCompartment count={allPlaylists.length} onClick={() => setActiveView("cassettes")} />
                  </div>

                  {/* Top-right: Tracks */}
                  <div className="relative aspect-square rounded-sm overflow-hidden">
                    <VinylCompartment count={savedTracks.length} onClick={() => setActiveView("vinyl")} />
                  </div>

                  {/* Bottom-left: Albums */}
                  <div className="relative aspect-square rounded-sm overflow-hidden">
                    <AlbumCompartment count={savedAlbums.length} onClick={() => setActiveView("records")} />
                  </div>

                  {/* Bottom-right: Artists */}
                  <div className="relative aspect-square rounded-sm overflow-hidden">
                    <ArtistCompartment count={savedArtists.length} onClick={() => setActiveView("folders")} />
                  </div>
                </div>
              </div>

              {/* Shadow beneath cabinet */}
              <div className="mx-8 h-6 rounded-b-[50%] bg-black/30 blur-xl -mt-2" />
            </div>
          )}
        </div>

        {/* Wall hooks decoration */}
        <div className="relative z-10 flex justify-center gap-20 mt-2 mb-8 opacity-20">
          <div className="h-[1px] w-8 bg-[#C4A45A]/30" />
          <div className="h-[1px] w-8 bg-[#C4A45A]/30" />
        </div>
      </div>

      {/* ═══ OVERLAY PANELS ═══ */}

      {activeView === "cassettes" && (
        <OverlayPanel
          title="Playlists"
          subtitle={`${allPlaylists.length} playlists & mixes`}
          onClose={() => setActiveView(null)}
          action={
            <button
              onClick={() => { setActiveView(null); setModal("choose"); }}
              className="flex items-center gap-1.5 rounded-lg bg-accent/10 px-3 py-1.5 text-[11px] font-medium text-accent ring-1 ring-accent/20 transition-all hover:bg-accent/20"
            >
              <Plus className="h-3 w-3" />
              Add
            </button>
          }
        >
          {allPlaylists.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-muted/30">
              <Music className="h-12 w-12" />
              <p className="mt-3 text-xs font-medium text-muted/40">No playlists yet</p>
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
          title="Saved Tracks"
          subtitle={`${savedTracks.length} records`}
          onClose={() => setActiveView(null)}
        >
          {savedTracks.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-muted/30">
              <Music className="h-12 w-12" />
              <p className="mt-3 text-xs font-medium text-muted/40">No saved tracks</p>
              <p className="mt-1 text-[10px] text-muted/20">Save tracks to add them here</p>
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
          title="Saved Albums"
          subtitle={`${savedAlbums.length} releases`}
          onClose={() => setActiveView(null)}
        >
          {savedAlbums.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-muted/30">
              <Music className="h-12 w-12" />
              <p className="mt-3 text-xs font-medium text-muted/40">No saved albums</p>
              <p className="mt-1 text-[10px] text-muted/20">Save albums to fill your rack</p>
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
          title="Saved Artists"
          subtitle={`${savedArtists.length} artists`}
          onClose={() => setActiveView(null)}
        >
          {savedArtists.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-muted/30">
              <Music className="h-12 w-12" />
              <p className="mt-3 text-xs font-medium text-muted/40">No saved artists</p>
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
                      <p className="text-sm font-medium text-white/90">Create new playlist</p>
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
                      <p className="text-sm font-medium text-white/90">Import playlist</p>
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
                  <h3 className="text-base font-semibold text-white/90">Import playlist</h3>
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
                  <h3 className="text-base font-semibold text-white/90">Create new playlist</h3>
                </div>
                <input
                  type="text"
                  placeholder="Playlist name"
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
                    {creating ? "Creating..." : "Create"}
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
