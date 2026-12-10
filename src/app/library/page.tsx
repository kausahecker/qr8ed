"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Plus, Music, X, ChevronLeft, User, Users, Heart, Disc, Mic2 } from "lucide-react";
import AppShell from "@/components/app-shell";

type SavedPlaylist = { id: string; spotifyId?: string; youtubeId?: string; source?: string; name: string; image?: string; tracks: number; owner: string; ownerId?: string | null };
type SavedItem = { id: string; type: string; entityId: string; name: string; artist?: string; image?: string; slug: string };
type LibraryTab = "playlists" | "tracks" | "artists" | "albums";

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

type ModalMode = null | "choose" | "import" | "create";

function isOwnPlaylist(p: SavedPlaylist, userId: string): boolean {
  if (!p.ownerId) return true;
  return p.ownerId === userId;
}

function useImageColor(src: string | undefined): string | null {
  const [color, setColor] = useState<string | null>(null);
  useEffect(() => {
    if (!src) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 8;
        canvas.height = 8;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 8, 8);
        const data = ctx.getImageData(0, 0, 8, 8).data;
        let rSum = 0, gSum = 0, bSum = 0, count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const max = Math.max(r, g, b), min = Math.min(r, g, b);
          const sat = max === 0 ? 0 : (max - min) / max;
          const bright = max / 255;
          if (sat > 0.1 && bright > 0.1 && bright < 0.95) {
            rSum += r; gSum += g; bSum += b; count++;
          }
        }
        if (count < 4) {
          for (let i = 0; i < data.length; i += 4) {
            rSum += data[i]; gSum += data[i + 1]; bSum += data[i + 2]; count++;
          }
        }
        if (count > 0) setColor(`${Math.round(rSum / count)}, ${Math.round(gSum / count)}, ${Math.round(bSum / count)}`);
      } catch {}
    };
    img.src = src;
  }, [src]);
  return color;
}

function PlaylistCard({ p, onRemove, isMine }: { p: SavedPlaylist; onRemove: (id: string) => void; isMine: boolean }) {
  const tint = useImageColor(p.image);
  return (
    <div className="group relative">
      <Link href={
        p.youtubeId ? `/playlist/${p.id}?source=youtube` :
        p.spotifyId && !p.spotifyId.startsWith("local_") ? `/playlist/${p.spotifyId}` :
        `/playlist/${p.id}?source=${p.source || "custom"}`
      }>
        {/* Cassette body */}
        <div
          className="relative overflow-hidden rounded-lg transition-all duration-300 group-hover:shadow-xl"
          style={{
            aspectRatio: "1.6 / 1",
            background: tint
              ? `linear-gradient(180deg, rgba(${tint}, 0.12) 0%, rgba(${tint}, 0.04) 50%, #111114 100%)`
              : "linear-gradient(180deg, #1a1a1e 0%, #111114 100%)",
            boxShadow: tint
              ? `inset 0 1px 0 rgba(${tint}, 0.15), inset 0 -1px 0 rgba(0,0,0,0.3), 0 2px 12px rgba(0,0,0,0.5)`
              : "inset 0 1px 0 rgba(255,255,255,0.08), inset 0 -1px 0 rgba(0,0,0,0.3), 0 2px 12px rgba(0,0,0,0.5)",
            border: tint
              ? `1px solid rgba(${tint}, 0.12)`
              : "1px solid rgba(255,255,255,0.06)",
          }}
        >
          {/* Screw holes */}
          <div className="absolute top-[6%] left-[6%] h-[5%] w-[3%] rounded-full" style={{ background: "radial-gradient(circle, #0a0a0a 40%, #222 70%, #1a1a1a 100%)", boxShadow: "inset 0 0.5px 1px rgba(0,0,0,0.8), 0 0.5px 0 rgba(255,255,255,0.05)" }} />
          <div className="absolute top-[6%] right-[6%] h-[5%] w-[3%] rounded-full" style={{ background: "radial-gradient(circle, #0a0a0a 40%, #222 70%, #1a1a1a 100%)", boxShadow: "inset 0 0.5px 1px rgba(0,0,0,0.8), 0 0.5px 0 rgba(255,255,255,0.05)" }} />

          {/* Tape window — recessed clear viewing area */}
          <div
            className="absolute overflow-hidden"
            style={{
              top: "14%", left: "18%", right: "18%", height: "42%",
              borderRadius: "4px",
              background: "linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.03) 100%)",
              boxShadow: "inset 0 1px 3px rgba(0,0,0,0.5), inset 0 -0.5px 0 rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            {/* Left reel hub */}
            <div
              className="absolute rounded-full transition-transform duration-700 group-hover:rotate-[120deg]"
              style={{
                top: "12%", left: "6%",
                width: "38%", height: "76%",
                background: `
                  radial-gradient(circle, #111 12%, transparent 13%),
                  radial-gradient(circle, transparent 14%, #1a1a1a 15%, #1a1a1a 20%, transparent 21%),
                  radial-gradient(circle, transparent 28%, #1e1e1e 29%, #1e1e1e 32%, transparent 33%),
                  radial-gradient(circle, transparent 42%, #1a1a1a 43%, #1a1a1a 46%, transparent 47%),
                  radial-gradient(circle, transparent 58%, #1e1e1e 59%, #1e1e1e 61%, transparent 62%),
                  radial-gradient(circle, transparent 74%, #1a1a1a 75%, #1a1a1a 77%, transparent 78%),
                  radial-gradient(circle, #151515 100%, transparent 100%)
                `,
                boxShadow: "0 0 4px rgba(0,0,0,0.4), 0 0 1px rgba(255,255,255,0.05)",
              }}
            >
              {/* Reel spokes */}
              <div className="absolute inset-[20%] rounded-full" style={{ background: "conic-gradient(from 0deg, transparent 0deg, #2a2a2a 2deg, transparent 4deg, transparent 56deg, #2a2a2a 58deg, transparent 60deg, transparent 116deg, #2a2a2a 118deg, transparent 120deg, transparent 176deg, #2a2a2a 178deg, transparent 180deg, transparent 236deg, #2a2a2a 238deg, transparent 240deg, transparent 296deg, #2a2a2a 298deg, transparent 300deg, transparent 360deg)" }} />
            </div>
            {/* Right reel hub */}
            <div
              className="absolute rounded-full transition-transform duration-700 group-hover:-rotate-[120deg]"
              style={{
                top: "12%", right: "6%",
                width: "38%", height: "76%",
                background: `
                  radial-gradient(circle, #111 12%, transparent 13%),
                  radial-gradient(circle, transparent 14%, #1a1a1a 15%, #1a1a1a 20%, transparent 21%),
                  radial-gradient(circle, transparent 28%, #1e1e1e 29%, #1e1e1e 32%, transparent 33%),
                  radial-gradient(circle, transparent 42%, #1a1a1a 43%, #1a1a1a 46%, transparent 47%),
                  radial-gradient(circle, transparent 58%, #1e1e1e 59%, #1e1e1e 61%, transparent 62%),
                  radial-gradient(circle, transparent 74%, #1a1a1a 75%, #1a1a1a 77%, transparent 78%),
                  radial-gradient(circle, #151515 100%, transparent 100%)
                `,
                boxShadow: "0 0 4px rgba(0,0,0,0.4), 0 0 1px rgba(255,255,255,0.05)",
              }}
            >
              <div className="absolute inset-[20%] rounded-full" style={{ background: "conic-gradient(from 0deg, transparent 0deg, #2a2a2a 2deg, transparent 4deg, transparent 56deg, #2a2a2a 58deg, transparent 60deg, transparent 116deg, #2a2a2a 118deg, transparent 120deg, transparent 176deg, #2a2a2a 178deg, transparent 180deg, transparent 236deg, #2a2a2a 238deg, transparent 240deg, transparent 296deg, #2a2a2a 298deg, transparent 300deg, transparent 360deg)" }} />
            </div>
            {/* Tape path between reels */}
            <div className="absolute" style={{ top: "44%", left: "25%", right: "25%", height: "2px", background: "linear-gradient(90deg, transparent 0%, #1a1a1a 10%, #222 50%, #1a1a1a 90%, transparent 100%)" }} />
            {/* Tape curves */}
            <div className="absolute" style={{ top: "46%", left: "2%", width: "24%", height: "50%", borderBottom: "2px solid #1e1e1e", borderLeft: "2px solid #1e1e1e", borderRadius: "0 0 0 50%", borderRight: "none", borderTop: "none" }} />
            <div className="absolute" style={{ top: "46%", right: "2%", width: "24%", height: "50%", borderBottom: "2px solid #1e1e1e", borderRight: "2px solid #1e1e1e", borderRadius: "0 0 50% 0", borderLeft: "none", borderTop: "none" }} />
            {/* Head guide */}
            <div className="absolute" style={{ bottom: "2%", left: "32%", right: "32%", height: "12%", background: "#181818", borderRadius: "2px 2px 0 0", boxShadow: "inset 0 0.5px 1px rgba(255,255,255,0.06)" }} />
          </div>

          {/* Cover art — square, left-aligned, full uncropped */}
          <div
            className="absolute overflow-hidden z-10"
            style={{
              bottom: "8%", left: "5%",
              width: "30%", height: "36%",
              borderRadius: "3px",
              border: "1px solid rgba(255,255,255,0.08)",
              boxShadow: "0 1px 4px rgba(0,0,0,0.4)",
            }}
          >
            {p.image ? (
              <img src={p.image} alt="" className="h-full w-full object-contain bg-black" />
            ) : (
              <div className="h-full w-full bg-[#1a1a1e] flex items-center justify-center">
                <Music className="h-5 w-5 text-white/20" />
              </div>
            )}
          </div>

          {/* Source badge — on the cassette body */}
          {(p.source === "spotify" || p.spotifyId) && (
            <div className="absolute bottom-[10%] right-[6%] flex h-4 w-4 items-center justify-center rounded-full bg-[#1DB954] shadow-sm z-10">
              <svg className="h-2.5 w-2.5" viewBox="0 0 24 24" fill="white">
                <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
              </svg>
            </div>
          )}
          {(p.source === "youtube" || p.youtubeId) && (
            <div className="absolute bottom-[10%] right-[6%] flex h-4 w-4 items-center justify-center rounded-full bg-[#FF0000] shadow-sm z-10">
              <svg className="h-2.5 w-2.5" viewBox="0 0 24 24" fill="white">
                <path d="M10 15l5.19-3L10 9v6m11.56-7.83c.13.47.22 1.1.28 1.9.07.8.1 1.49.1 2.09L22 12c0 2.19-.16 3.8-.44 4.83-.25.9-.83 1.48-1.73 1.73-.47.13-1.33.22-2.65.28-1.3.07-2.49.1-3.59.1L12 19c-4.19 0-6.8-.16-7.83-.44-.9-.25-1.48-.83-1.73-1.73-.13-.47-.22-1.1-.28-1.9-.07-.8-.1-1.49-.1-2.09L2 12c0-2.19.16-3.8.44-4.83.25-.9.83-1.48 1.73-1.73.47-.13 1.33-.22 2.65-.28 1.3-.07 2.49-.1 3.59-.1L12 5c4.19 0 6.8.16 7.83.44.9.25 1.48.83 1.73 1.73z"/>
              </svg>
            </div>
          )}
          {!isMine && (
            <div className="absolute bottom-[10%] right-[6%] flex items-center gap-0.5 rounded-full bg-purple-500/80 backdrop-blur-sm px-1.5 py-0.5 text-[7px] font-medium text-white shadow-sm z-10">
              <Users className="h-2 w-2" />
              {p.owner}
            </div>
          )}

          {/* Bottom grip lines */}
          <div className="absolute bottom-[2%] left-1/2 -translate-x-1/2 flex gap-[3px]">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-[3px] w-[6px] rounded-[1px] bg-white/[0.04]" style={{ boxShadow: "inset 0 0.5px 0 rgba(255,255,255,0.03)" }} />
            ))}
          </div>

          {/* Shell seam line */}
          <div className="pointer-events-none absolute top-1/2 left-[4%] right-[4%] h-px bg-white/[0.03]" />

          {/* Subtle shell highlight */}
          <div className="pointer-events-none absolute inset-0 rounded-lg" style={{ background: "linear-gradient(170deg, rgba(255,255,255,0.04) 0%, transparent 30%, transparent 100%)" }} />

          {/* Hover glow */}
          <div className="pointer-events-none absolute inset-0 rounded-lg opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ boxShadow: tint ? `inset 0 0 15px rgba(${tint}, 0.06), 0 0 15px rgba(${tint}, 0.1)` : "inset 0 0 15px rgba(255,255,255,0.03), 0 0 15px rgba(96,165,250,0.06)" }} />
        </div>

        <p className="mt-2.5 truncate text-sm font-medium transition-colors group-hover:text-accent">{p.name}</p>
        {isMine && p.source !== "custom" && <p className="truncate text-xs text-muted">{p.owner}</p>}
        {isMine && p.source === "custom" && <p className="truncate text-xs text-muted">Custom playlist</p>}
        {!isMine && <p className="truncate text-xs text-purple-400/70">by {p.owner}</p>}
      </Link>
      <button
        onClick={() => onRemove(p.id)}
        className="absolute top-1.5 right-1.5 rounded-full bg-black/70 backdrop-blur-sm p-1.5 text-white opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive"
        title="Remove from library"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

function PlaylistSection({ title, icon, playlists, onRemove, isMine, count }: {
  title: string; icon: React.ReactNode; playlists: SavedPlaylist[]; onRemove: (id: string) => void; isMine: boolean; count: number;
}) {
  if (playlists.length === 0) return null;
  return (
    <section className="mb-10">
      <div className="mb-4 flex items-center gap-2.5">
        <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${isMine ? "bg-accent/10 text-accent" : "bg-purple-500/10 text-purple-400"}`}>
          {icon}
        </div>
        <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
        <span className="text-xs text-muted">{count}</span>
      </div>
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {playlists.map((p) => (
          <PlaylistCard key={p.id} p={p} onRemove={onRemove} isMine={isMine} />
        ))}
      </div>
    </section>
  );
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 200);
}

export default function LibraryPage() {
  const { data: session } = useSession();
  const [playlists, setPlaylists] = useState<SavedPlaylist[]>([]);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<ModalMode>(null);
  const [tab, setTab] = useState<LibraryTab>("playlists");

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
  const myPlaylists = playlists.filter((p) => isOwnPlaylist(p, userId));
  const savedPlaylists = playlists.filter((p) => !isOwnPlaylist(p, userId));

  const savedTracks = savedItems.filter((i) => i.type === "track");
  const savedArtists = savedItems.filter((i) => i.type === "artist");
  const savedAlbums = savedItems.filter((i) => i.type === "album");

  const handleRemoveSaved = async (item: SavedItem) => {
    setSavedItems((prev) => prev.filter((i) => i.id !== item.id));
    await fetch("/api/library/saved", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: item.type, entityId: item.entityId, slug: item.slug }),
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

  const tabs: { key: LibraryTab; label: string; icon: React.ReactNode; count: number }[] = [
    { key: "playlists", label: "Playlists", icon: <Music className="h-3.5 w-3.5" />, count: playlists.length },
    { key: "tracks", label: "Tracks", icon: <Heart className="h-3.5 w-3.5" />, count: savedTracks.length },
    { key: "artists", label: "Artists", icon: <Mic2 className="h-3.5 w-3.5" />, count: savedArtists.length },
    { key: "albums", label: "Albums", icon: <Disc className="h-3.5 w-3.5" />, count: savedAlbums.length },
  ];

  return (
    <AppShell>
      <div className="p-5 sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">Library</h2>
          {tab === "playlists" && (
            <button
              onClick={() => setModal("choose")}
              className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-accent-hover active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              Add Playlist
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="mb-8 flex gap-1 rounded-xl bg-white/[0.04] p-1 ring-1 ring-white/[0.06]">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                tab === t.key
                  ? "bg-accent text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-white/[0.04]"
              }`}
            >
              {t.icon}
              <span className="hidden sm:inline">{t.label}</span>
              {t.count > 0 && <span className={`text-xs ${tab === t.key ? "text-white/70" : "text-muted"}`}>{t.count}</span>}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-muted border-t-accent" />
          </div>
        ) : tab === "playlists" ? (
          playlists.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted">
              <Music className="h-14 w-14 mb-4 opacity-40" />
              <p className="text-sm font-medium">No playlists yet</p>
              <p className="text-xs mt-1 text-muted-foreground">Hit &quot;Add Playlist&quot; to get started</p>
            </div>
          ) : (
            <>
              <PlaylistSection
                title="My Playlists"
                icon={<User className="h-3.5 w-3.5" />}
                playlists={myPlaylists}
                onRemove={handleRemove}
                isMine={true}
                count={myPlaylists.length}
              />
              <PlaylistSection
                title="Saved Playlists"
                icon={<Users className="h-3.5 w-3.5" />}
                playlists={savedPlaylists}
                onRemove={handleRemove}
                isMine={false}
                count={savedPlaylists.length}
              />
            </>
          )
        ) : tab === "tracks" ? (
          savedTracks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted">
              <Heart className="h-14 w-14 mb-4 opacity-40" />
              <p className="text-sm font-medium">No saved tracks</p>
              <p className="text-xs mt-1 text-muted-foreground">Save tracks from their pages to see them here</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {savedTracks.map((item) => (
                <div key={item.id} className="group relative">
                  <Link href={`/track/${item.slug}?track=${encodeURIComponent(item.name)}&artist=${encodeURIComponent(item.artist ?? "")}`}>
                    {/* Vinyl record */}
                    <div className="relative mx-auto aspect-square">
                      <div
                        className="h-full w-full rounded-full transition-transform duration-700 group-hover:rotate-[30deg]"
                        style={{
                          background: `
                            radial-gradient(circle at center, transparent 36%, #18181b 37%, #18181b 38%, transparent 39%),
                            radial-gradient(circle at center, transparent 44%, #1f1f23 44.5%, #1f1f23 45%, transparent 45.5%),
                            radial-gradient(circle at center, transparent 52%, #18181b 52.5%, #18181b 53%, transparent 53.5%),
                            radial-gradient(circle at center, transparent 60%, #1f1f23 60.5%, #1f1f23 61%, transparent 61.5%),
                            radial-gradient(circle at center, transparent 68%, #18181b 68.5%, #18181b 69%, transparent 69.5%),
                            radial-gradient(circle at center, transparent 76%, #1f1f23 76.5%, #1f1f23 77%, transparent 77.5%),
                            radial-gradient(circle at center, transparent 84%, #18181b 84.5%, #18181b 85%, transparent 85.5%),
                            radial-gradient(circle at center, transparent 92%, #1f1f23 92.5%, #1f1f23 93%, transparent 93.5%),
                            radial-gradient(circle, #111113 98%, #09090b 100%)
                          `,
                          boxShadow: "0 0 0 1px #1f1f23, 0 4px 16px rgba(0,0,0,0.5)",
                        }}
                      >
                        {/* Center label */}
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="h-[42%] w-[42%] rounded-full overflow-hidden ring-2 ring-[#2a2a2e] shadow-inner">
                            {item.image ? (
                              <img src={item.image} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <div className="h-full w-full bg-surface flex items-center justify-center">
                                <Music className="h-6 w-6 text-muted" />
                              </div>
                            )}
                          </div>
                        </div>
                        {/* Spindle hole */}
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-background ring-1 ring-[#2a2a2e]" />
                      </div>
                    </div>
                    <p className="mt-2.5 truncate text-sm font-medium text-center transition-colors group-hover:text-accent">{item.name}</p>
                    {item.artist && <p className="truncate text-xs text-muted text-center">{item.artist}</p>}
                  </Link>
                  <button
                    onClick={() => handleRemoveSaved(item)}
                    className="absolute top-1 right-1 rounded-full bg-black/70 backdrop-blur-sm p-1.5 text-white opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive z-10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )
        ) : tab === "artists" ? (
          savedArtists.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted">
              <Mic2 className="h-14 w-14 mb-4 opacity-40" />
              <p className="text-sm font-medium">No saved artists</p>
              <p className="text-xs mt-1 text-muted-foreground">Save artists from their pages to see them here</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {savedArtists.map((item) => (
                <div key={item.id} className="group relative text-center">
                  <Link href={`/artist/${item.slug}?name=${encodeURIComponent(item.name)}`}>
                    <div className="relative mx-auto aspect-square overflow-hidden rounded-full bg-surface ring-1 ring-border transition-all group-hover:ring-accent/30 group-hover:shadow-lg group-hover:shadow-accent/5">
                      {item.image ? (
                        <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted">
                          <Mic2 className="h-10 w-10 opacity-40" />
                        </div>
                      )}
                    </div>
                    <p className="mt-2.5 truncate text-sm font-medium transition-colors group-hover:text-accent">{item.name}</p>
                  </Link>
                  <button
                    onClick={() => handleRemoveSaved(item)}
                    className="absolute top-1.5 right-1.5 rounded-full bg-black/70 backdrop-blur-sm p-1.5 text-white opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )
        ) : (
          savedAlbums.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted">
              <Disc className="h-14 w-14 mb-4 opacity-40" />
              <p className="text-sm font-medium">No saved albums</p>
              <p className="text-xs mt-1 text-muted-foreground">Save albums from their pages to see them here</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {savedAlbums.map((item) => (
                <div key={item.id} className="group/sleeve relative">
                  <Link href={`/album/${item.slug}?album=${encodeURIComponent(item.name)}&artist=${encodeURIComponent(item.artist ?? "")}`}>
                    {/* Album sleeve + vinyl combo */}
                    <div className="relative aspect-square pr-4">
                      {/* Vinyl disc — behind the sleeve, peeks out right on hover */}
                      <div
                        className="absolute top-0 left-3 h-full w-full rounded-full shadow-xl transition-all duration-500 ease-out group-hover/sleeve:left-[40%]"
                        style={{
                          background: `
                            radial-gradient(circle at center, transparent 28%, #1a1a1d 28.5%, transparent 29%, transparent 36%, #1a1a1d 36.5%, transparent 37%,
                            transparent 48%, #1a1a1d 48.5%, transparent 49%, transparent 62%, #1a1a1d 62.5%, transparent 63%,
                            transparent 78%, #1a1a1d 78.5%, transparent 79%, transparent 93%, #1a1a1d 93.5%, transparent 94%),
                            radial-gradient(circle at center, #111113 27%, #0d0d0f 100%)
                          `,
                        }}
                      >
                        {/* Center label */}
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="h-[38%] w-[38%] rounded-full overflow-hidden ring-2 ring-white/10 shadow-inner">
                            {item.image ? (
                              <img src={item.image} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-surface">
                                <Music className="h-5 w-5 text-muted" />
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-background ring-1 ring-white/20" />
                      </div>

                      {/* Album sleeve (cover art) — on top */}
                      <div className="relative h-full w-full rounded-lg overflow-hidden ring-1 ring-border shadow-xl z-10">
                        {item.image ? (
                          <img src={item.image} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-surface text-muted">
                            <Disc className="h-10 w-10 opacity-40" />
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="mt-2.5 truncate text-sm font-medium transition-colors group-hover/sleeve:text-accent">{item.name}</p>
                    {item.artist && <p className="truncate text-xs text-muted">{item.artist}</p>}
                  </Link>
                  <button
                    onClick={() => handleRemoveSaved(item)}
                    className="absolute top-1.5 right-5 rounded-full bg-black/70 backdrop-blur-sm p-1.5 text-white opacity-0 transition-all group-hover/sleeve:opacity-100 hover:bg-destructive z-20"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )
        )}
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md" onClick={closeModal}>
          <div className="w-full max-w-sm mx-4 rounded-2xl ring-1 ring-border bg-background p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>

            {modal === "choose" && (
              <>
                <h3 className="text-base font-semibold mb-5">Add Playlist</h3>
                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => setModal("create")}
                    className="flex items-center gap-3 rounded-xl ring-1 ring-border p-4 text-left transition-all hover:bg-surface-hover hover:ring-accent/30"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                      <Plus className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Create playlist</p>
                      <p className="text-xs text-muted">Start a new empty playlist</p>
                    </div>
                  </button>
                  <button
                    onClick={() => setModal("import")}
                    className="flex items-center gap-3 rounded-xl ring-1 ring-border p-4 text-left transition-all hover:bg-surface-hover hover:ring-accent/30"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-purple-500/10 text-purple-400">
                      <Music className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Import playlist</p>
                      <p className="text-xs text-muted">From Spotify or YouTube Music</p>
                    </div>
                  </button>
                </div>
                <button onClick={closeModal} className="mt-5 w-full rounded-lg ring-1 ring-border py-2.5 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground">
                  Cancel
                </button>
              </>
            )}

            {modal === "import" && (
              <>
                <div className="flex items-center gap-2.5 mb-5">
                  <button onClick={() => setModal("choose")} className="text-muted hover:text-foreground transition-colors p-0.5">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <h3 className="text-base font-semibold">Import playlist</h3>
                </div>
                <input
                  type="text"
                  placeholder="Spotify or YouTube Music playlist URL..."
                  value={importUrl}
                  onChange={(e) => { setImportUrl(e.target.value); setImportError(null); }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleImport(); }}
                  autoFocus
                  className="w-full rounded-lg ring-1 ring-border bg-surface py-2.5 px-3.5 text-sm text-foreground placeholder:text-muted outline-none transition-all focus:ring-accent"
                />
                {importError && <p className="mt-2 text-xs text-red-400">{importError}</p>}
                <div className="mt-5 flex gap-2.5">
                  <button onClick={closeModal} className="flex-1 rounded-lg ring-1 ring-border py-2.5 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground">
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
                  <button onClick={() => setModal("choose")} className="text-muted hover:text-foreground transition-colors p-0.5">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <h3 className="text-base font-semibold">Create playlist</h3>
                </div>
                <input
                  type="text"
                  placeholder="Playlist name"
                  value={createName}
                  onChange={(e) => { setCreateName(e.target.value); setCreateError(null); }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); }}
                  autoFocus
                  className="w-full rounded-lg ring-1 ring-border bg-surface py-2.5 px-3.5 text-sm text-foreground placeholder:text-muted outline-none transition-all focus:ring-accent"
                />
                {createError && <p className="mt-2 text-xs text-red-400">{createError}</p>}
                <div className="mt-5 flex gap-2.5">
                  <button onClick={closeModal} className="flex-1 rounded-lg ring-1 ring-border py-2.5 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground">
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
