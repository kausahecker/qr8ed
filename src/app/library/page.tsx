"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Plus, Music, X, ChevronLeft, Users } from "lucide-react";
import AppShell from "@/components/app-shell";

type SavedPlaylist = { id: string; spotifyId?: string; youtubeId?: string; source?: string; name: string; image?: string; tracks: number; owner: string; ownerId?: string | null };
type SavedItem = { id: string; type: string; entityId: string; name: string; artist?: string; image?: string; slug: string };
type ModalMode = null | "choose" | "import" | "create";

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

/* ─── SVG Icons ─── */

function VinylIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2a10 10 0 0 1 0 20" strokeOpacity="0.3" />
    </svg>
  );
}

function CassetteIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <circle cx="8" cy="12" r="2" />
      <circle cx="16" cy="12" r="2" />
      <path d="M10 12h4" />
      <path d="M6 19l2-4h8l2 4" />
    </svg>
  );
}

function FolderIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4h5l2 2h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
    </svg>
  );
}

/* ─── Cassette Tape Card (Playlists) ─── */

function CassetteTape({ p, onRemove, isMine }: { p: SavedPlaylist; onRemove: (id: string) => void; isMine: boolean }) {
  const href = p.youtubeId ? `/playlist/${p.id}?source=youtube` :
    p.spotifyId && !p.spotifyId.startsWith("local_") ? `/playlist/${p.spotifyId}` :
    `/playlist/${p.id}?source=${p.source || "custom"}`;

  return (
    <div className="group relative">
      <Link href={href}>
        <div className="relative overflow-hidden rounded-lg bg-gradient-to-b from-[#1a1714] to-[#0f0d0b] ring-1 ring-amber-900/30 transition-all duration-300 hover:ring-amber-500/40 hover:shadow-lg hover:shadow-amber-900/20 hover:-translate-y-0.5">
          {/* Cassette body */}
          <div className="relative px-3 pt-3 pb-2">
            {/* Label area with artwork */}
            <div className="relative overflow-hidden rounded-md bg-[#1c1917] ring-1 ring-amber-900/20 aspect-[1.6/1]">
              {p.image ? (
                <img src={p.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60 transition-opacity group-hover:opacity-80" />
              ) : null}
              <div className="relative z-10 flex h-full flex-col justify-between p-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200/90 drop-shadow-md line-clamp-1">{p.name}</p>
                <div className="flex items-center justify-between">
                  <p className="text-[9px] text-amber-400/60 uppercase tracking-widest">
                    {p.source === "custom" ? "MIX" : p.source === "spotify" ? "SPT" : p.source === "youtube" ? "YT" : "TAPE"}
                  </p>
                  <p className="text-[9px] text-amber-400/50">{p.tracks} tracks</p>
                </div>
              </div>
            </div>
            {/* Tape reels */}
            <div className="mt-2 flex items-center justify-between px-4">
              <div className="h-5 w-5 rounded-full border border-amber-800/40 bg-[#0a0908] flex items-center justify-center">
                <div className="h-1.5 w-1.5 rounded-full bg-amber-900/60" />
              </div>
              <div className="flex-1 mx-3 h-[1px] bg-gradient-to-r from-amber-900/20 via-amber-800/40 to-amber-900/20" />
              <div className="h-5 w-5 rounded-full border border-amber-800/40 bg-[#0a0908] flex items-center justify-center">
                <div className="h-1.5 w-1.5 rounded-full bg-amber-900/60" />
              </div>
            </div>
          </div>
          {/* Source badge */}
          {(p.source === "spotify" || p.spotifyId) && (
            <div className="absolute top-2 right-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#1DB954] shadow-md">
              <svg className="h-2.5 w-2.5" viewBox="0 0 24 24" fill="white"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>
            </div>
          )}
          {(p.source === "youtube" || p.youtubeId) && (
            <div className="absolute top-2 right-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#FF0000] shadow-md">
              <svg className="h-2.5 w-2.5" viewBox="0 0 24 24" fill="white"><path d="M10 15l5.19-3L10 9v6m11.56-7.83c.13.47.22 1.1.28 1.9.07.8.1 1.49.1 2.09L22 12c0 2.19-.16 3.8-.44 4.83-.25.9-.83 1.48-1.73 1.73-.47.13-1.33.22-2.65.28-1.3.07-2.49.1-3.59.1L12 19c-4.19 0-6.8-.16-7.83-.44-.9-.25-1.48-.83-1.73-1.73-.13-.47-.22-1.1-.28-1.9-.07-.8-.1-1.49-.1-2.09L2 12c0-2.19.16-3.8.44-4.83.25-.9.83-1.48 1.73-1.73.47-.13 1.33-.22 2.65-.28 1.3-.07 2.49-.1 3.59-.1L12 5c4.19 0 6.8.16 7.83.44.9.25 1.48.83 1.73 1.73z"/></svg>
            </div>
          )}
          {!isMine && (
            <div className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-purple-500/80 backdrop-blur-sm px-1.5 py-0.5 text-[9px] font-medium text-white shadow-md">
              <Users className="h-2 w-2" />
              {p.owner}
            </div>
          )}
        </div>
      </Link>
      <p className="mt-2 truncate text-xs font-medium text-amber-200/80 transition-colors group-hover:text-amber-200">{p.name}</p>
      <p className="truncate text-[10px] text-amber-400/40">{isMine ? (p.source === "custom" ? "Custom mix" : p.owner) : `by ${p.owner}`}</p>
      <button
        onClick={() => onRemove(p.id)}
        className="absolute top-1 right-1 rounded-full bg-black/70 backdrop-blur-sm p-1 text-white/60 opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive hover:text-white"
        title="Remove"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

/* ─── Hanging Vinyl Record (Tracks) ─── */

function HangingVinyl({ item, onRemove }: { item: SavedItem; onRemove: (item: SavedItem) => void }) {
  return (
    <div className="group relative flex flex-col items-center">
      {/* String/wire */}
      <div className="w-[1px] h-6 bg-gradient-to-b from-white/10 to-white/30" />
      {/* Pin */}
      <div className="h-1.5 w-1.5 rounded-full bg-white/40 -mb-1 z-10" />
      <Link href={`/track/${item.slug}?track=${encodeURIComponent(item.name)}&artist=${encodeURIComponent(item.artist ?? "")}`}>
        <div className="relative transition-all duration-500 group-hover:-translate-y-1 group-hover:rotate-3">
          {/* Record disc */}
          <div className="relative h-28 w-28 sm:h-32 sm:w-32 rounded-full bg-[#0a0a0a] ring-1 ring-white/10 shadow-xl overflow-hidden">
            {/* Grooves */}
            <div className="absolute inset-0 rounded-full border-[6px] border-white/[0.03]" />
            <div className="absolute inset-3 rounded-full border-[4px] border-white/[0.03]" />
            <div className="absolute inset-6 rounded-full border-[3px] border-white/[0.03]" />
            {/* Label center */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-full overflow-hidden ring-1 ring-white/10 shadow-inner">
                {item.image ? (
                  <img src={item.image} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-accent/40 to-accent/10 flex items-center justify-center">
                    <Music className="h-4 w-4 text-white/60" />
                  </div>
                )}
              </div>
            </div>
            {/* Spindle hole */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-1.5 w-1.5 rounded-full bg-black ring-1 ring-white/10" />
            </div>
            {/* Shine */}
            <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white/[0.06] to-transparent" />
          </div>
        </div>
      </Link>
      <div className="mt-2.5 w-28 sm:w-32 text-center">
        <p className="truncate text-[11px] font-medium text-white/90 group-hover:text-accent transition-colors">{item.name}</p>
        {item.artist && <p className="truncate text-[10px] text-white/40">{item.artist}</p>}
      </div>
      <button
        onClick={() => onRemove(item)}
        className="absolute top-6 right-0 rounded-full bg-black/70 backdrop-blur-sm p-1 text-white/60 opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive hover:text-white"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

/* ─── Vinyl in Rack Sleeve (Albums) ─── */

function VinylSleeve({ item, onRemove }: { item: SavedItem; onRemove: (item: SavedItem) => void }) {
  return (
    <div className="group relative">
      <Link href={`/album/${item.slug}?album=${encodeURIComponent(item.name)}&artist=${encodeURIComponent(item.artist ?? "")}`}>
        <div className="relative transition-all duration-300 group-hover:-translate-y-2">
          {/* Vinyl peeking out the top */}
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 h-8 w-[85%] z-0">
            <div className="h-full w-full rounded-t-full bg-[#111] ring-1 ring-white/[0.06] overflow-hidden">
              <div className="absolute inset-0 rounded-t-full bg-gradient-to-b from-white/[0.04] to-transparent" />
            </div>
          </div>
          {/* Sleeve */}
          <div className="relative z-10 aspect-square overflow-hidden rounded-md bg-[#1a1714] ring-1 ring-amber-900/20 shadow-lg transition-all group-hover:ring-amber-500/30 group-hover:shadow-amber-900/10">
            {item.image ? (
              <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1c1917] to-[#0f0d0b] text-amber-800/40">
                <VinylIcon className="h-10 w-10" />
              </div>
            )}
            {/* Wear/texture overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/[0.03] to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 h-1/3 bg-gradient-to-t from-black/50 to-transparent" />
          </div>
        </div>
      </Link>
      <p className="mt-2.5 truncate text-xs font-medium text-amber-200/80 transition-colors group-hover:text-amber-200">{item.name}</p>
      {item.artist && <p className="truncate text-[10px] text-amber-400/40">{item.artist}</p>}
      <button
        onClick={() => onRemove(item)}
        className="absolute top-0 right-1 z-20 rounded-full bg-black/70 backdrop-blur-sm p-1 text-white/60 opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive hover:text-white"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

/* ─── Paper Folder Tab (Artists) ─── */

function ArtistFolder({ item, onRemove }: { item: SavedItem; onRemove: (item: SavedItem) => void }) {
  return (
    <div className="group relative">
      <Link href={`/artist/${item.slug}?name=${encodeURIComponent(item.name)}`}>
        <div className="relative transition-all duration-300 group-hover:-translate-y-1">
          {/* Folder tab */}
          <div className="absolute -top-2.5 left-2 h-3 w-14 rounded-t-md bg-[#2a2520] ring-1 ring-amber-900/20 ring-b-0 z-0" />
          {/* Folder body */}
          <div className="relative z-10 overflow-hidden rounded-lg bg-gradient-to-b from-[#2a2520] to-[#1a1714] ring-1 ring-amber-900/20 shadow-md transition-all group-hover:ring-amber-500/30 group-hover:shadow-amber-900/10">
            {/* Photo area */}
            <div className="aspect-square overflow-hidden">
              {item.image ? (
                <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 opacity-90 group-hover:opacity-100" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#2a2520] to-[#1a1714]">
                  <FolderIcon className="h-10 w-10 text-amber-800/30" />
                </div>
              )}
            </div>
            {/* Name strip at bottom */}
            <div className="border-t border-amber-900/20 bg-[#1a1714] px-2.5 py-2">
              <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-amber-200/80 group-hover:text-amber-200 transition-colors">{item.name}</p>
              <p className="text-[9px] text-amber-500/40 uppercase tracking-widest mt-0.5">Artist</p>
            </div>
            {/* Paper texture overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/[0.02] to-transparent pointer-events-none" />
          </div>
        </div>
      </Link>
      <button
        onClick={() => onRemove(item)}
        className="absolute -top-1 right-1 z-20 rounded-full bg-black/70 backdrop-blur-sm p-1 text-white/60 opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive hover:text-white"
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

/* ─── Section Wrapper ─── */

function BoothSection({ title, subtitle, icon, count, children, action }: {
  title: string; subtitle: string; icon: React.ReactNode; count: number; children: React.ReactNode; action?: React.ReactNode;
}) {
  return (
    <section className="mb-14">
      {/* Section header */}
      <div className="mb-5 flex items-end justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-900/20 text-amber-500/80 ring-1 ring-amber-900/30">
            {icon}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold tracking-tight text-amber-100/90">{title}</h3>
              <span className="text-[10px] text-amber-500/40 font-medium tabular-nums">{count}</span>
            </div>
            <p className="text-[10px] text-amber-500/30 uppercase tracking-widest">{subtitle}</p>
          </div>
        </div>
        {action}
      </div>
      {/* Shelf/surface line */}
      <div className="relative">
        {children}
        <div className="mt-4 h-[1px] bg-gradient-to-r from-transparent via-amber-900/30 to-transparent" />
      </div>
    </section>
  );
}

/* ─── Empty State ─── */

function EmptyBooth({ icon, label, hint }: { icon: React.ReactNode; label: string; hint: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-amber-800/40">
      {icon}
      <p className="mt-3 text-xs font-medium text-amber-500/40">{label}</p>
      <p className="mt-1 text-[10px] text-amber-800/30">{hint}</p>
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
      <div className="min-h-screen bg-gradient-to-b from-[#0d0b09] via-[#0a0908] to-black">
        {/* Booth ambient header */}
        <div className="relative overflow-hidden border-b border-amber-900/20 bg-gradient-to-r from-[#1a1714]/50 via-[#0d0b09] to-[#1a1714]/50 px-5 py-8 sm:px-8">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(217,119,6,0.06),transparent_70%)]" />
          <div className="relative flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-amber-100/90">The Booth</h1>
              <p className="mt-1 text-xs text-amber-500/40 uppercase tracking-[0.2em]">Your listening collection</p>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-8 space-y-0">
          {loading ? (
            <div className="flex justify-center py-20">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-amber-900/40 border-t-amber-500/80" />
            </div>
          ) : (
            <>
              {/* ── Cassette Rack: Playlists ── */}
              <BoothSection
                title="Cassette Rack"
                subtitle="Playlists & mixes"
                icon={<CassetteIcon className="h-4 w-4" />}
                count={allPlaylists.length}
                action={
                  <button
                    onClick={() => setModal("choose")}
                    className="flex items-center gap-1.5 rounded-lg bg-amber-900/20 px-3 py-1.5 text-[11px] font-medium text-amber-400/80 ring-1 ring-amber-900/30 transition-all hover:bg-amber-900/30 hover:text-amber-300 active:scale-[0.98]"
                  >
                    <Plus className="h-3 w-3" />
                    Add Tape
                  </button>
                }
              >
                {allPlaylists.length === 0 ? (
                  <EmptyBooth icon={<CassetteIcon className="h-12 w-12" />} label="No tapes yet" hint="Add a playlist to start your collection" />
                ) : (
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {allPlaylists.map((p) => (
                      <CassetteTape key={p.id} p={p} onRemove={handleRemove} isMine={isOwnPlaylist(p, userId)} />
                    ))}
                  </div>
                )}
              </BoothSection>

              {/* ── Hanging Board: Tracks ── */}
              <BoothSection
                title="The Board"
                subtitle="Hanging records"
                icon={<VinylIcon className="h-4 w-4" />}
                count={savedTracks.length}
              >
                {savedTracks.length === 0 ? (
                  <EmptyBooth icon={<VinylIcon className="h-12 w-12" />} label="No records hanging" hint="Save tracks to pin them to your board" />
                ) : (
                  <div className="flex gap-5 overflow-x-auto pb-4 scrollbar-hide sm:flex-wrap sm:overflow-visible">
                    {savedTracks.map((item) => (
                      <div key={item.id} className="shrink-0">
                        <HangingVinyl item={item} onRemove={handleRemoveSaved} />
                      </div>
                    ))}
                  </div>
                )}
              </BoothSection>

              {/* ── Vinyl Rack: Albums/Releases ── */}
              <BoothSection
                title="Vinyl Rack"
                subtitle="Saved releases"
                icon={<VinylIcon className="h-4 w-4" />}
                count={savedAlbums.length}
              >
                {savedAlbums.length === 0 ? (
                  <EmptyBooth icon={<VinylIcon className="h-12 w-12" />} label="Rack is empty" hint="Save albums to fill your vinyl rack" />
                ) : (
                  <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {savedAlbums.map((item) => (
                      <VinylSleeve key={item.id} item={item} onRemove={handleRemoveSaved} />
                    ))}
                  </div>
                )}
              </BoothSection>

              {/* ── Paper Folders: Artists ── */}
              <BoothSection
                title="The Files"
                subtitle="Artist folders"
                icon={<FolderIcon className="h-4 w-4" />}
                count={savedArtists.length}
              >
                {savedArtists.length === 0 ? (
                  <EmptyBooth icon={<FolderIcon className="h-12 w-12" />} label="No files yet" hint="Save artists to build your collection" />
                ) : (
                  <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {savedArtists.map((item) => (
                      <ArtistFolder key={item.id} item={item} onRemove={handleRemoveSaved} />
                    ))}
                  </div>
                )}
              </BoothSection>
            </>
          )}
        </div>
      </div>

      {/* ── Modals (unchanged) ── */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md" onClick={closeModal}>
          <div className="w-full max-w-sm mx-4 rounded-2xl ring-1 ring-amber-900/30 bg-[#0d0b09] p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>

            {modal === "choose" && (
              <>
                <h3 className="text-base font-semibold mb-5 text-amber-100/90">Add to Collection</h3>
                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => setModal("create")}
                    className="flex items-center gap-3 rounded-xl ring-1 ring-amber-900/30 p-4 text-left transition-all hover:bg-amber-900/10 hover:ring-amber-500/30"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-900/20 text-amber-400">
                      <Plus className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-amber-100/90">Record a new tape</p>
                      <p className="text-xs text-amber-500/40">Start an empty playlist</p>
                    </div>
                  </button>
                  <button
                    onClick={() => setModal("import")}
                    className="flex items-center gap-3 rounded-xl ring-1 ring-amber-900/30 p-4 text-left transition-all hover:bg-amber-900/10 hover:ring-amber-500/30"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-900/20 text-amber-400">
                      <Music className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-amber-100/90">Import a tape</p>
                      <p className="text-xs text-amber-500/40">From Spotify or YouTube Music</p>
                    </div>
                  </button>
                </div>
                <button onClick={closeModal} className="mt-5 w-full rounded-lg ring-1 ring-amber-900/30 py-2.5 text-sm text-amber-500/50 transition-colors hover:bg-amber-900/10 hover:text-amber-400">
                  Cancel
                </button>
              </>
            )}

            {modal === "import" && (
              <>
                <div className="flex items-center gap-2.5 mb-5">
                  <button onClick={() => setModal("choose")} className="text-amber-500/50 hover:text-amber-400 transition-colors p-0.5">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <h3 className="text-base font-semibold text-amber-100/90">Import a tape</h3>
                </div>
                <input
                  type="text"
                  placeholder="Spotify or YouTube Music playlist URL..."
                  value={importUrl}
                  onChange={(e) => { setImportUrl(e.target.value); setImportError(null); }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleImport(); }}
                  autoFocus
                  className="w-full rounded-lg ring-1 ring-amber-900/30 bg-[#1a1714] py-2.5 px-3.5 text-sm text-amber-100 placeholder:text-amber-800/40 outline-none transition-all focus:ring-amber-500/50"
                />
                {importError && <p className="mt-2 text-xs text-red-400">{importError}</p>}
                <div className="mt-5 flex gap-2.5">
                  <button onClick={closeModal} className="flex-1 rounded-lg ring-1 ring-amber-900/30 py-2.5 text-sm text-amber-500/50 transition-colors hover:bg-amber-900/10 hover:text-amber-400">
                    Cancel
                  </button>
                  <button
                    onClick={handleImport}
                    disabled={importing || !importUrl.trim()}
                    className="flex-1 rounded-lg bg-amber-800/50 py-2.5 text-sm font-medium text-amber-100 transition-all hover:bg-amber-700/50 disabled:opacity-50 active:scale-[0.98]"
                  >
                    {importing ? "Importing..." : "Import"}
                  </button>
                </div>
              </>
            )}

            {modal === "create" && (
              <>
                <div className="flex items-center gap-2.5 mb-5">
                  <button onClick={() => setModal("choose")} className="text-amber-500/50 hover:text-amber-400 transition-colors p-0.5">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <h3 className="text-base font-semibold text-amber-100/90">Record a new tape</h3>
                </div>
                <input
                  type="text"
                  placeholder="Tape name"
                  value={createName}
                  onChange={(e) => { setCreateName(e.target.value); setCreateError(null); }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); }}
                  autoFocus
                  className="w-full rounded-lg ring-1 ring-amber-900/30 bg-[#1a1714] py-2.5 px-3.5 text-sm text-amber-100 placeholder:text-amber-800/40 outline-none transition-all focus:ring-amber-500/50"
                />
                {createError && <p className="mt-2 text-xs text-red-400">{createError}</p>}
                <div className="mt-5 flex gap-2.5">
                  <button onClick={closeModal} className="flex-1 rounded-lg ring-1 ring-amber-900/30 py-2.5 text-sm text-amber-500/50 transition-colors hover:bg-amber-900/10 hover:text-amber-400">
                    Cancel
                  </button>
                  <button
                    onClick={handleCreate}
                    disabled={creating || !createName.trim()}
                    className="flex-1 rounded-lg bg-amber-800/50 py-2.5 text-sm font-medium text-amber-100 transition-all hover:bg-amber-700/50 disabled:opacity-50 active:scale-[0.98]"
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
