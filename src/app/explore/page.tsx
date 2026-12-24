"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  Search, X, Music, User, UserPlus, Check, Clock, Plus, Heart, Mic2, Disc,
  AudioLines, Swords, ChevronLeft, LayoutGrid, Trophy, ListMusic,
} from "lucide-react";
import AppShell from "@/components/app-shell";
import EntityLink from "@/components/entity-link";
import CollectionRow from "@/components/collection-row";


function titleCase(s: string) {
  return s === s.toLowerCase() ? s.replace(/\b\w/g, c => c.toUpperCase()) : s;
}

type Track = { id: string; name: string; artist: string; release: string; image?: string; duration_ms: number; url?: string };
type Artist = { id: string; name: string; image?: string; genres: string[]; followers: number; url?: string };
type Release = { id: string; name: string; image?: string; artist: string; releaseDate: string; totalTracks: number; type: string; url?: string };
type Playlist = { id: string; name: string; image?: string; owner: string; totalTracks: number; url?: string };
type UserResult = { id: string; name: string | null; image: string | null; friendship: { status: string; direction: "sent" | "received" } | null };
type CollectionData = { key: string; title: string; description: string; entityTypes: string[]; empty?: boolean; items: { type: "track" | "artist" | "release" | "snippet" | "user" | "playlist"; id: string; name: string; subtitle?: string; image?: string | null; slug?: string; extra?: Record<string, unknown> }[] };
type SavedPlaylist = { id: string; spotifyId?: string; youtubeId?: string; source?: string; name: string; image?: string; tracks: number; owner: string; ownerId?: string | null; isPublic?: boolean; isCollaborative?: boolean; collaboratorRole?: string };
type SavedItem = { id: string; type: string; entityId: string; name: string; artist?: string; image?: string; slug: string };
type LibraryTab = "playlists" | "tracks" | "artists" | "releases" | "snippets" | "comparisons";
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

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 200);
}

export default function ExplorePage() {
  return <Suspense><ExploreContent /></Suspense>;
}

function ExploreContent() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();

  // Search state
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searchArtists, setSearchArtists] = useState<Artist[]>([]);
  const [searchReleases, setSearchReleases] = useState<Release[]>([]);
  const [searchPlaylists, setSearchPlaylists] = useState<Playlist[]>([]);
  const [searchUsers, setSearchUsers] = useState<UserResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [requestLoading, setRequestLoading] = useState<Set<string>>(new Set());
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Collections state
  const [collections, setCollections] = useState<CollectionData[]>([]);
  const [collectionsLoading, setCollectionsLoading] = useState(true);
  const [hiddenCollections, setHiddenCollections] = useState<Set<string>>(new Set());
  const [collectionOrder, setCollectionOrder] = useState<string[] | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  // Library state
  const [playlists, setPlaylists] = useState<SavedPlaylist[]>([]);
  const [collabPlaylists, setCollabPlaylists] = useState<SavedPlaylist[]>([]);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(true);
  const [libraryTab, setLibraryTab] = useState<LibraryTab>("playlists");
  const [modal, setModal] = useState<ModalMode>(null);
  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [createName, setCreateName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Load collections
  useEffect(() => {
    Promise.all([
      fetch("/api/collections").then((r) => r.json()),
      fetch("/api/preferences").then((r) => r.json()).catch(() => ({ preferences: {} })),
    ]).then(([colData, prefData]) => {
      setCollections(colData.collections ?? []);
      const hidden = prefData.preferences?.hiddenCollections as string[] | undefined;
      if (hidden) setHiddenCollections(new Set(hidden));
      const order = prefData.preferences?.collectionOrder as string[] | undefined;
      if (order) setCollectionOrder(order);
    }).catch(() => {}).finally(() => setCollectionsLoading(false));
  }, []);

  // Load library
  useEffect(() => {
    Promise.all([
      fetch("/api/library", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/library/saved", { cache: "no-store" }).then((r) => r.json()),
    ]).then(([libData, savedData]) => {
      setPlaylists(libData.playlists ?? []);
      setCollabPlaylists(libData.collabPlaylists ?? []);
      setSavedItems(savedData.items ?? []);
    }).catch(() => {}).finally(() => setLibraryLoading(false));
  }, []);

  // Search
  useEffect(() => {
    clearTimeout(searchTimeout.current);
    const q = query.trim();
    if (!q) {
      setSearchResults([]); setSearchArtists([]); setSearchReleases([]); setSearchPlaylists([]); setSearchUsers([]);
      return;
    }
    setSearchLoading(true);
    searchTimeout.current = setTimeout(() => {
      Promise.all([
        fetch(`/api/spotify/search?q=${encodeURIComponent(q)}`).then((r) => r.json()).catch(() => ({})),
        fetch(`/api/friends/search?q=${encodeURIComponent(q)}`).then((r) => r.json()).catch(() => ({ users: [] })),
      ]).then(([music, people]) => {
        setSearchResults(music.tracks ?? []);
        setSearchArtists(music.artists ?? []);
        setSearchReleases(music.releases ?? []);
        setSearchPlaylists(music.playlists ?? []);
        setSearchUsers(people.users ?? []);
      }).finally(() => setSearchLoading(false));
    }, 300);
    return () => clearTimeout(searchTimeout.current);
  }, [query]);

  const orderedCollections = (() => {
    if (!collectionOrder) return collections;
    const byKey = new Map(collections.map((c) => [c.key, c]));
    const ordered: CollectionData[] = [];
    for (const key of collectionOrder) { const c = byKey.get(key); if (c) { ordered.push(c); byKey.delete(key); } }
    for (const c of byKey.values()) ordered.push(c);
    const withData = ordered.filter((c) => c.items.length > 0);
    const noData = ordered.filter((c) => c.items.length === 0);
    return [...withData, ...noData];
  })();

  const toggleCollectionVisibility = (key: string) => {
    setHiddenCollections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      fetch("/api/preferences", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: "hiddenCollections", value: Array.from(next) }) }).catch(() => {});
      return next;
    });
  };

  const saveOrder = useCallback((keys: string[]) => {
    setCollectionOrder(keys);
    fetch("/api/preferences", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: "collectionOrder", value: keys }) }).catch(() => {});
  }, []);

  const handleDragStart = useCallback((idx: number) => (e: React.DragEvent) => { setDragIdx(idx); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(idx)); }, []);
  const handleDragEnd = useCallback(() => { setDragIdx(null); }, []);
  const handleDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }, []);
  const handleDrop = useCallback((targetIdx: number) => (e: React.DragEvent) => {
    e.preventDefault();
    const fromIdx = dragIdx;
    if (fromIdx === null || fromIdx === targetIdx) return;
    const ordered = [...orderedCollections];
    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(targetIdx, 0, moved);
    setCollections(ordered);
    saveOrder(ordered.map((c) => c.key));
    setDragIdx(null);
  }, [dragIdx, orderedCollections, saveOrder]);

  const sendRequest = async (userId: string) => {
    setRequestLoading((prev) => new Set(prev).add(userId));
    try {
      const res = await fetch("/api/friends/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId }) });
      if (res.ok) setSearchUsers((prev) => prev.map((u) => u.id === userId ? { ...u, friendship: { status: "pending", direction: "sent" as const } } : u));
    } catch {}
    setRequestLoading((prev) => { const next = new Set(prev); next.delete(userId); return next; });
  };

  // Library helpers
  const userId = session?.user?.id ?? "";
  const myPlaylists = playlists.filter((p) => isOwnPlaylist(p, userId));
  const savedPlaylists = playlists.filter((p) => !isOwnPlaylist(p, userId));
  const savedTracks = savedItems.filter((i) => i.type === "track");
  const savedArtists = savedItems.filter((i) => i.type === "artist");
  const savedReleases = savedItems.filter((i) => i.type === "release");
  const savedSnippets = savedItems.filter((i) => i.type === "snippet");
  const savedComparisons = savedItems.filter((i) => i.type === "comparison" || i.type === "tier-list" || i.type === "bracket");

  const handleRemoveSaved = async (item: SavedItem) => {
    setSavedItems((prev) => prev.filter((i) => i.id !== item.id));
    await fetch("/api/library/saved", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: item.type, entityId: item.entityId, slug: item.slug }) });
  };

  const closeModal = () => { setModal(null); setImportUrl(""); setImportError(null); setCreateName(""); setCreateError(null); };

  const handleImport = async () => {
    setImportError(null);
    const { source: importSource, id } = detectImportSource(importUrl);
    if (!importSource || !id) { setImportError("Paste a Spotify or YouTube Music playlist URL"); return; }
    if (importSource === "spotify" && playlists.some((p) => p.spotifyId === id)) { setImportError("Already in your library"); return; }
    if (importSource === "youtube" && playlists.some((p) => p.youtubeId === id)) { setImportError("Already in your library"); return; }
    setImporting(true);
    try {
      const apiUrl = importSource === "youtube" ? `/api/youtube/playlists/${id}` : `/api/spotify/playlists/${id}`;
      const res = await fetch(apiUrl);
      if (!res.ok) { const err = await res.json().catch(() => ({})); setImportError(importSource === "youtube" && res.status === 403 ? "Sign out and back in to grant YouTube access." : err.error || "Could not find that playlist. Make sure it's public."); return; }
      const data = await res.json();
      const pl = data.playlist;
      if (!pl) { setImportError("Could not find that playlist."); return; }
      const libraryPayload = importSource === "youtube" ? { playlists: [{ youtubeId: pl.id, name: pl.name, image: pl.image, tracks: data.total ?? 0, owner: pl.owner }] } : { playlists: [{ spotifyId: pl.id, name: pl.name, image: pl.image, tracks: data.total ?? 0, owner: pl.owner }] };
      await fetch("/api/library", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(libraryPayload) });
      const newPlaylist: SavedPlaylist = { id: pl.id, ...(importSource === "youtube" ? { youtubeId: pl.id } : { spotifyId: pl.id }), source: importSource, name: pl.name, image: pl.image, tracks: data.total ?? 0, owner: pl.owner };
      setPlaylists([newPlaylist, ...playlists]);
      closeModal();
    } catch { setImportError("Something went wrong. Try again."); } finally { setImporting(false); }
  };

  const handleCreate = async () => {
    setCreateError(null);
    const name = createName.trim();
    if (!name) { setCreateError("Give your playlist a name"); return; }
    setCreating(true);
    try {
      const res = await fetch("/api/library", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      const data = await res.json();
      const created = data.playlist;
      if (created) setPlaylists([{ id: created.id, source: "custom", name, tracks: 0, owner: "you" }, ...playlists]);
      closeModal();
    } catch { setCreateError("Something went wrong. Try again."); } finally { setCreating(false); }
  };

  const handleRemovePlaylist = async (id: string) => {
    setPlaylists(playlists.filter((p) => p.id !== id));
    await fetch("/api/library", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
  };

  useEffect(() => {
    if (!modal) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") setModal(null); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [modal]);

  const libraryTabs: { key: LibraryTab; label: string; icon: React.ReactNode; count: number }[] = [
    { key: "playlists", label: "Playlists", icon: <Music className="h-3.5 w-3.5" />, count: playlists.length },
    { key: "tracks", label: "Tracks", icon: <Heart className="h-3.5 w-3.5" />, count: savedTracks.length },
    { key: "artists", label: "Artists", icon: <Mic2 className="h-3.5 w-3.5" />, count: savedArtists.length },
    { key: "releases", label: "Releases", icon: <Disc className="h-3.5 w-3.5" />, count: savedReleases.length },
    { key: "snippets", label: "Snippets", icon: <AudioLines className="h-3.5 w-3.5" />, count: savedSnippets.length },
    { key: "comparisons", label: "Comparisons", icon: <Swords className="h-3.5 w-3.5" />, count: savedComparisons.length },
  ];

  const isSearching = query.trim().length > 0;

  return (
    <AppShell>
      <div className="p-5 sm:p-8">
        {/* Search bar */}
        <div className="mb-6">
          <div className="relative max-w-lg">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted pointer-events-none" />
            <input
              type="text"
              placeholder="Search artists, releases, songs, playlists, people..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl ring-1 ring-border bg-surface/80 py-2.5 pl-10 pr-10 text-sm text-foreground placeholder:text-muted outline-none transition-all focus:ring-accent"
            />
            {query && (
              <button onClick={() => setQuery("")} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground active:text-foreground transition-colors">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {isSearching ? (
          /* ===== SEARCH RESULTS ===== */
          <div>
            {searchLoading ? (
              <div className="flex justify-center py-12">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-muted border-t-accent" />
              </div>
            ) : searchResults.length === 0 && searchArtists.length === 0 && searchReleases.length === 0 && searchPlaylists.length === 0 && searchUsers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                <Search className="h-10 w-10 mb-3 opacity-30" />
                <p className="text-sm">No results for &ldquo;{query}&rdquo;</p>
              </div>
            ) : (
              <div className="flex flex-col gap-10">
                {searchArtists.length > 0 && (
                  <div>
                    <h3 className="flex items-center gap-2 text-xs font-semibold text-muted uppercase tracking-widest mb-4"><span className="h-1 w-1 rounded-full bg-accent" />Artists</h3>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {searchArtists.map((a) => (
                        <EntityLink key={a.id} artist={a.name} spotifyId={a.id} type="artist" className="group flex flex-col items-center gap-2.5 rounded-xl p-3 transition-all hover:bg-surface/80 active:bg-surface/80 text-left">
                          {a.image ? <img src={a.image} alt="" className="h-24 w-24 rounded-full object-cover shadow-md ring-1 ring-white/5" /> : <div className="flex h-24 w-24 items-center justify-center rounded-full bg-surface ring-1 ring-border text-muted shadow-md"><User className="h-10 w-10 opacity-40" /></div>}
                          <p className="truncate text-sm font-medium text-center w-full transition-colors group-hover:text-accent group-active:text-accent">{a.name}</p>
                          {a.genres.length > 0 && <p className="truncate text-xs text-muted text-center w-full">{a.genres.join(", ")}</p>}
                        </EntityLink>
                      ))}
                    </div>
                  </div>
                )}
                {searchUsers.length > 0 && (
                  <div>
                    <h3 className="flex items-center gap-2 text-xs font-semibold text-muted uppercase tracking-widest mb-4"><span className="h-1 w-1 rounded-full bg-purple-400" />People</h3>
                    <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {searchUsers.map((u) => {
                        const isFriend = u.friendship?.status === "accepted";
                        const isPending = u.friendship?.status === "pending";
                        return (
                          <div key={u.id} className="group flex flex-col items-center">
                            <Link href={`/user/${u.id}`} className="flex flex-col items-center">
                              {u.image ? <img src={u.image} alt="" className="h-16 w-16 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" /> : <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border text-muted"><User className="h-7 w-7" /></div>}
                              <p className="mt-2 truncate text-sm font-medium transition-colors group-hover:text-accent group-active:text-accent">{u.name ?? "Unknown"}</p>
                            </Link>
                            <div className="mt-1.5">
                              {isFriend ? <span className="flex items-center gap-1 text-[11px] text-green-400"><Check className="h-3 w-3" />Friends</span>
                              : isPending && u.friendship?.direction === "sent" ? <span className="flex items-center gap-1 text-[11px] text-muted"><Clock className="h-3 w-3" />Sent</span>
                              : isPending && u.friendship?.direction === "received" ? <Link href={`/user/${u.id}`} className="rounded-lg bg-purple-500 px-3 py-1.5 text-[11px] font-medium text-white hover:opacity-90 active:opacity-90 press">View request</Link>
                              : <button onClick={() => sendRequest(u.id)} disabled={requestLoading.has(u.id)} className="flex items-center gap-1 rounded-full ring-1 ring-purple-400/50 px-3 py-1 text-[11px] font-medium text-purple-400 hover:bg-purple-400/10 active:bg-purple-400/10 disabled:opacity-50 press"><UserPlus className="h-3 w-3" />Add</button>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                {searchReleases.length > 0 && (
                  <div>
                    <h3 className="flex items-center gap-2 text-xs font-semibold text-muted uppercase tracking-widest mb-4"><span className="h-1 w-1 rounded-full bg-accent" />Releases</h3>
                    <div className="grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {searchReleases.map((a) => (
                        <EntityLink key={a.id} artist={a.artist} release={a.name} spotifyId={a.id} type="release" className="group/sleeve text-left">
                          <div className="relative aspect-square rounded-lg overflow-hidden ring-1 ring-border shadow-xl">
                            {a.image ? <img src={a.image} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center bg-surface text-muted"><Music className="h-10 w-10 opacity-40" /></div>}
                          </div>
                          <p className="mt-2 truncate text-sm font-medium tracking-tight transition-colors group-hover/sleeve:text-accent group-active/sleeve:text-accent">{a.name}</p>
                          <p className="truncate text-xs text-muted">{titleCase(a.artist)} &middot; {a.releaseDate?.slice(0, 4)} &middot; {a.type}</p>
                        </EntityLink>
                      ))}
                    </div>
                  </div>
                )}
                {searchResults.length > 0 && (
                  <div>
                    <h3 className="flex items-center gap-2 text-xs font-semibold text-muted uppercase tracking-widest mb-4"><span className="h-1 w-1 rounded-full bg-accent" />Songs</h3>
                    <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {searchResults.map((t) => (
                        <EntityLink key={t.id} track={t.name} artist={t.artist} release={t.release} type="track" className="group text-center">
                          <div className="relative mx-auto aspect-square rounded-lg overflow-hidden ring-1 ring-border">
                            {t.image ? <img src={t.image} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full bg-surface flex items-center justify-center"><Music className="h-6 w-6 text-muted" /></div>}
                          </div>
                          <p className="mt-2.5 truncate text-sm font-medium tracking-tight transition-colors group-hover:text-accent group-active:text-accent">{t.name}</p>
                          <p className="truncate text-xs text-muted">{titleCase(t.artist)}</p>
                        </EntityLink>
                      ))}
                    </div>
                  </div>
                )}
                {searchPlaylists.length > 0 && (
                  <div>
                    <h3 className="flex items-center gap-2 text-xs font-semibold text-muted uppercase tracking-widest mb-4"><span className="h-1 w-1 rounded-full bg-accent" />Playlists</h3>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {searchPlaylists.map((p) => (
                        <Link key={p.id} href={`/playlist/${p.id}`} className="group text-left">
                          <div className="relative aspect-square rounded-lg overflow-hidden ring-1 ring-border">
                            {p.image ? <img src={p.image} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center bg-surface text-muted"><ListMusic className="h-8 w-8 opacity-40" /></div>}
                          </div>
                          <p className="mt-2 truncate text-sm font-medium tracking-tight transition-colors group-hover:text-accent group-active:text-accent">{p.name}</p>
                          <p className="truncate text-xs text-muted">{p.owner}{p.totalTracks > 0 ? ` · ${p.totalTracks} tracks` : ""}</p>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* ===== LIBRARY + COLLECTIONS ===== */
          <div>
            {/* Library section */}
            <div className="mb-10">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold tracking-tight">Your Library</h2>
                {libraryTab === "playlists" && (
                  <button onClick={() => setModal("choose")} className="flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-accent-hover active:scale-[0.98]">
                    <Plus className="h-4 w-4" />Add Playlist
                  </button>
                )}
              </div>

              {/* Library tabs */}
              <div className="mb-6 flex gap-1 rounded-xl bg-white/[0.04] p-1 ring-1 ring-border overflow-x-auto scrollbar-hide">
                {libraryTabs.map((t) => (
                  <button key={t.key} onClick={() => setLibraryTab(t.key)} className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-all whitespace-nowrap ${libraryTab === t.key ? "bg-accent text-white shadow-sm" : "text-muted-foreground hover:text-foreground hover:bg-surface-hover active:text-foreground active:bg-surface-hover"}`}>
                    {t.icon}
                    <span className="hidden sm:inline">{t.label}</span>
                    {t.count > 0 && <span className={`text-xs ${libraryTab === t.key ? "text-white/70" : "text-muted"}`}>{t.count}</span>}
                  </button>
                ))}
              </div>

              {libraryLoading ? (
                <div className="flex justify-center py-16"><div className="h-7 w-7 animate-spin rounded-full border-2 border-muted border-t-accent" /></div>
              ) : libraryTab === "playlists" ? (
                playlists.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-muted"><Music className="h-14 w-14 mb-4 opacity-40" /><p className="text-sm font-medium">No playlists yet</p></div>
                ) : (
                  <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {playlists.map((p) => (
                      <div key={p.id} className="group relative">
                        <Link href={p.youtubeId ? `/playlist/${p.id}?source=youtube` : p.spotifyId && !p.spotifyId.startsWith("local_") ? `/playlist/${p.spotifyId}` : `/playlist/${p.id}?source=${p.source || "custom"}`}>
                          <div className="relative aspect-square rounded-lg overflow-hidden ring-1 ring-border transition-all group-hover:ring-accent/30 group-active:ring-accent/30">
                            {p.image ? <img src={p.image} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center bg-surface text-muted"><Music className="h-8 w-8 opacity-40" /></div>}
                          </div>
                          <p className="mt-2 truncate text-sm font-medium transition-colors group-hover:text-accent group-active:text-accent">{p.name}</p>
                          <p className="truncate text-xs text-muted">{p.tracks} track{p.tracks !== 1 ? "s" : ""}</p>
                        </Link>
                        <button onClick={() => handleRemovePlaylist(p.id)} className="absolute top-1.5 right-1.5 rounded-full bg-black/70 backdrop-blur-sm p-1.5 text-white opacity-0 transition-all group-hover:opacity-100 group-active:opacity-100 hover:bg-destructive active:bg-destructive"><X className="h-3 w-3" /></button>
                      </div>
                    ))}
                  </div>
                )
              ) : libraryTab === "tracks" ? (
                savedTracks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-muted"><Heart className="h-14 w-14 mb-4 opacity-40" /><p className="text-sm font-medium">No saved tracks</p></div>
                ) : (
                  <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {savedTracks.map((item) => (
                      <div key={item.id} className="group relative">
                        <Link href={`/track/${item.slug}?track=${encodeURIComponent(item.name)}&artist=${encodeURIComponent(item.artist ?? "")}`}>
                          <div className="relative aspect-square rounded-lg overflow-hidden ring-1 ring-border transition-all group-hover:ring-accent/30 group-active:ring-accent/30">
                            {item.image ? <img src={item.image} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full bg-surface flex items-center justify-center"><Music className="h-6 w-6 text-muted" /></div>}
                          </div>
                          <p className="mt-2 truncate text-sm font-medium text-center transition-colors group-hover:text-accent group-active:text-accent">{item.name}</p>
                          {item.artist && <p className="truncate text-xs text-muted text-center">{item.artist}</p>}
                        </Link>
                        <button onClick={() => handleRemoveSaved(item)} className="absolute top-1 right-1 rounded-full bg-black/70 backdrop-blur-sm p-1.5 text-white opacity-0 transition-all group-hover:opacity-100 group-active:opacity-100 hover:bg-destructive active:bg-destructive z-10"><X className="h-3 w-3" /></button>
                      </div>
                    ))}
                  </div>
                )
              ) : libraryTab === "artists" ? (
                savedArtists.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-muted"><Mic2 className="h-14 w-14 mb-4 opacity-40" /><p className="text-sm font-medium">No saved artists</p></div>
                ) : (
                  <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {savedArtists.map((item) => (
                      <div key={item.id} className="group relative text-center">
                        <Link href={`/artist/${item.slug}?name=${encodeURIComponent(item.name)}`}>
                          <div className="relative mx-auto aspect-square overflow-hidden rounded-full bg-surface ring-1 ring-border transition-all group-hover:ring-accent/30 group-active:ring-accent/30">
                            {item.image ? <img src={item.image} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-muted"><Mic2 className="h-10 w-10 opacity-40" /></div>}
                          </div>
                          <p className="mt-2 truncate text-sm font-medium transition-colors group-hover:text-accent group-active:text-accent">{item.name}</p>
                        </Link>
                        <button onClick={() => handleRemoveSaved(item)} className="absolute top-1.5 right-1.5 rounded-full bg-black/70 backdrop-blur-sm p-1.5 text-white opacity-0 transition-all group-hover:opacity-100 group-active:opacity-100 hover:bg-destructive active:bg-destructive"><X className="h-3 w-3" /></button>
                      </div>
                    ))}
                  </div>
                )
              ) : libraryTab === "releases" ? (
                savedReleases.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-muted"><Disc className="h-14 w-14 mb-4 opacity-40" /><p className="text-sm font-medium">No saved releases</p></div>
                ) : (
                  <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {savedReleases.map((item) => (
                      <div key={item.id} className="group relative">
                        <Link href={`/release/${item.slug}?release=${encodeURIComponent(item.name)}&artist=${encodeURIComponent(item.artist ?? "")}`}>
                          <div className="relative aspect-square rounded-lg overflow-hidden ring-1 ring-border transition-all group-hover:ring-accent/30 group-active:ring-accent/30">
                            {item.image ? <img src={item.image} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center bg-surface text-muted"><Disc className="h-10 w-10 opacity-40" /></div>}
                          </div>
                          <p className="mt-2 truncate text-sm font-medium transition-colors group-hover:text-accent group-active:text-accent">{item.name}</p>
                          {item.artist && <p className="truncate text-xs text-muted">{item.artist}</p>}
                        </Link>
                        <button onClick={() => handleRemoveSaved(item)} className="absolute top-1.5 right-1.5 rounded-full bg-black/70 backdrop-blur-sm p-1.5 text-white opacity-0 transition-all group-hover:opacity-100 group-active:opacity-100 hover:bg-destructive active:bg-destructive z-20"><X className="h-3 w-3" /></button>
                      </div>
                    ))}
                  </div>
                )
              ) : libraryTab === "snippets" ? (
                savedSnippets.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-muted"><AudioLines className="h-14 w-14 mb-4 opacity-40" /><p className="text-sm font-medium">No saved snippets</p></div>
                ) : (
                  <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {savedSnippets.map((item) => (
                      <div key={item.id} className="group relative">
                        <Link href={`/snippet/${item.slug}`}>
                          <div className="relative aspect-square rounded-lg overflow-hidden ring-1 ring-border transition-all group-hover:ring-accent/30 group-active:ring-accent/30">
                            {item.image ? <img src={item.image} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-muted"><AudioLines className="h-10 w-10 opacity-40" /></div>}
                            <div className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/70 backdrop-blur-sm px-2 py-0.5"><AudioLines className="h-2.5 w-2.5 text-accent" /><span className="text-[9px] font-semibold uppercase tracking-widest text-accent">Snippet</span></div>
                          </div>
                          <p className="mt-2 truncate text-sm font-medium text-center transition-colors group-hover:text-accent group-active:text-accent">{item.name}</p>
                          {item.artist && <p className="truncate text-xs text-muted text-center">{item.artist}</p>}
                        </Link>
                        <button onClick={() => handleRemoveSaved(item)} className="absolute top-1 right-1 rounded-full bg-black/70 backdrop-blur-sm p-1.5 text-white opacity-0 transition-all group-hover:opacity-100 group-active:opacity-100 hover:bg-destructive active:bg-destructive z-10"><X className="h-3 w-3" /></button>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                savedComparisons.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-muted"><Swords className="h-14 w-14 mb-4 opacity-40" /><p className="text-sm font-medium">No saved comparisons</p></div>
                ) : (
                  <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {savedComparisons.map((item) => {
                      const isBracket = item.type === "bracket";
                      const viewParam = isBracket ? "bracket" : "tier-list";
                      const Icon = isBracket ? Trophy : LayoutGrid;
                      const label = isBracket ? "Bracket" : "Tier List";
                      const gradient = isBracket ? "from-amber-500/10 via-accent/10 to-purple-500/10" : "from-red-500/10 via-yellow-500/10 to-blue-500/10";
                      return (
                        <div key={item.id} className="group relative">
                          <Link href={`/community?view=${viewParam}&id=${item.entityId}`}>
                            <div className={`relative aspect-square rounded-lg overflow-hidden ring-1 ring-border transition-all group-hover:ring-accent/30 group-active:ring-accent/30`}>
                              <div className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${gradient}`}><Icon className="h-10 w-10 text-muted-foreground/40" /></div>
                              <div className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/70 backdrop-blur-sm px-2 py-0.5"><Icon className="h-2.5 w-2.5 text-amber-400" /><span className="text-[9px] font-semibold uppercase tracking-widest text-amber-400">{label}</span></div>
                            </div>
                            <p className="mt-2 truncate text-sm font-medium text-center transition-colors group-hover:text-accent group-active:text-accent">{item.name}</p>
                          </Link>
                          <button onClick={() => handleRemoveSaved(item)} className="absolute top-1 right-1 rounded-full bg-black/70 backdrop-blur-sm p-1.5 text-white opacity-0 transition-all group-hover:opacity-100 group-active:opacity-100 hover:bg-destructive active:bg-destructive z-10"><X className="h-3 w-3" /></button>
                        </div>
                      );
                    })}
                  </div>
                )
              )}
            </div>

            {/* Collections section */}
            {collectionsLoading ? (
              <div className="flex justify-center py-8"><div className="h-7 w-7 animate-spin rounded-full border-2 border-muted border-t-accent" /></div>
            ) : collections.length > 0 ? (
              <div className="flex flex-col gap-6">
                <h3 className="text-xs font-semibold text-muted uppercase tracking-widest flex items-center gap-2">
                  <span className="h-1 w-1 rounded-full bg-purple-400" />Collections
                </h3>
                {orderedCollections.map((c, idx) => (
                  <CollectionRow
                    key={c.key}
                    title={c.title}
                    description={c.description}
                    items={c.items}
                    collectionKey={c.key}
                    hidden={hiddenCollections.has(c.key)}
                    onToggleHidden={() => toggleCollectionVisibility(c.key)}
                    dragHandleProps={{
                      draggable: true,
                      onDragStart: handleDragStart(idx),
                      onDragEnd: handleDragEnd,
                      onDragOver: handleDragOver,
                      onDrop: handleDrop(idx),
                    }}
                  />
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Modals */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={closeModal}>
          <div className="w-full max-w-sm mx-4 rounded-2xl ring-1 ring-border/80 bg-background p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            {modal === "choose" && (
              <>
                <h3 className="text-base font-semibold mb-5">Add Playlist</h3>
                <div className="flex flex-col gap-3">
                  <button onClick={() => setModal("create")} className="flex items-center gap-3 rounded-xl ring-1 ring-border p-4 text-left transition-all hover:bg-surface-hover hover:ring-accent/30 active:bg-surface-hover active:ring-accent/30 press">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent"><Plus className="h-5 w-5" /></div>
                    <div><p className="text-sm font-medium">Create playlist</p><p className="text-xs text-muted">Start a new empty playlist</p></div>
                  </button>
                  <button onClick={() => setModal("import")} className="flex items-center gap-3 rounded-xl ring-1 ring-border p-4 text-left transition-all hover:bg-surface-hover hover:ring-accent/30 active:bg-surface-hover active:ring-accent/30 press">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-purple-500/10 text-purple-400"><Music className="h-5 w-5" /></div>
                    <div><p className="text-sm font-medium">Import playlist</p><p className="text-xs text-muted">From Spotify or YouTube Music</p></div>
                  </button>
                </div>
                <button onClick={closeModal} className="mt-5 w-full rounded-lg ring-1 ring-border py-2.5 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground active:bg-surface-hover active:text-foreground press">Cancel</button>
              </>
            )}
            {modal === "import" && (
              <>
                <div className="flex items-center gap-2.5 mb-5">
                  <button onClick={() => setModal("choose")} className="text-muted hover:text-foreground active:text-foreground transition-colors p-0.5 press"><ChevronLeft className="h-4 w-4" /></button>
                  <h3 className="text-base font-semibold">Import playlist</h3>
                </div>
                <input type="text" placeholder="Spotify or YouTube Music playlist URL..." value={importUrl} onChange={(e) => { setImportUrl(e.target.value); setImportError(null); }} onKeyDown={(e) => { if (e.key === "Enter") handleImport(); }} autoFocus className="w-full rounded-lg ring-1 ring-border bg-surface py-2.5 px-3.5 text-sm text-foreground placeholder:text-muted outline-none transition-all focus:ring-accent" />
                {importError && <p className="mt-2 text-xs text-red-400">{importError}</p>}
                <div className="mt-5 flex gap-2.5">
                  <button onClick={closeModal} className="flex-1 rounded-lg ring-1 ring-border py-2.5 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground active:bg-surface-hover active:text-foreground press">Cancel</button>
                  <button onClick={handleImport} disabled={importing || !importUrl.trim()} className="flex-1 rounded-lg bg-accent py-2.5 text-sm font-medium text-white transition-all hover:bg-accent-hover disabled:opacity-50 active:scale-[0.98]">{importing ? "Importing..." : "Import"}</button>
                </div>
              </>
            )}
            {modal === "create" && (
              <>
                <div className="flex items-center gap-2.5 mb-5">
                  <button onClick={() => setModal("choose")} className="text-muted hover:text-foreground active:text-foreground transition-colors p-0.5 press"><ChevronLeft className="h-4 w-4" /></button>
                  <h3 className="text-base font-semibold">Create playlist</h3>
                </div>
                <input type="text" placeholder="Playlist name" value={createName} onChange={(e) => { setCreateName(e.target.value); setCreateError(null); }} onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); }} autoFocus className="w-full rounded-lg ring-1 ring-border bg-surface py-2.5 px-3.5 text-sm text-foreground placeholder:text-muted outline-none transition-all focus:ring-accent" />
                {createError && <p className="mt-2 text-xs text-red-400">{createError}</p>}
                <div className="mt-5 flex gap-2.5">
                  <button onClick={closeModal} className="flex-1 rounded-lg ring-1 ring-border py-2.5 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground active:bg-surface-hover active:text-foreground press">Cancel</button>
                  <button onClick={handleCreate} disabled={creating || !createName.trim()} className="flex-1 rounded-lg bg-accent py-2.5 text-sm font-medium text-white transition-all hover:bg-accent-hover disabled:opacity-50 active:scale-[0.98]">{creating ? "Creating..." : "Create"}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
