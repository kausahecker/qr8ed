"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search, X, Music, User, UserPlus, Check, Clock, ListMusic, Eye, EyeOff } from "lucide-react";
import AppShell from "@/components/app-shell";
import EntityLink from "@/components/entity-link";
import CollectionRow, { CollectionCard } from "@/components/collection-row";
import { useImageColor } from "@/lib/use-image-color";

function titleCase(s: string) {
  return s === s.toLowerCase() ? s.replace(/\b\w/g, c => c.toUpperCase()) : s;
}

type Track = {
  id: string; name: string; artist: string; album: string;
  image?: string; duration_ms: number; url?: string;
};

type Artist = {
  id: string; name: string; image?: string;
  genres: string[]; followers: number; url?: string;
};

type Album = {
  id: string; name: string; image?: string; artist: string;
  releaseDate: string; totalTracks: number; type: string; url?: string;
};

type Playlist = {
  id: string; name: string; image?: string;
  owner: string; totalTracks: number; url?: string;
};

type UserResult = {
  id: string; name: string | null; image: string | null;
  friendship: { status: string; direction: "sent" | "received" } | null;
};

type CollectionData = {
  key: string;
  title: string;
  description: string;
  entityTypes: string[];
  empty?: boolean;
  items: {
    type: "track" | "artist" | "album" | "user" | "playlist";
    id: string;
    name: string;
    subtitle?: string;
    image?: string | null;
    slug?: string;
    extra?: Record<string, unknown>;
  }[];
};

export default function DiscoverPage() {
  return (
    <Suspense>
      <DiscoverContent />
    </Suspense>
  );
}

function SearchPlaylistCassette({ playlist: p }: { playlist: Playlist }) {
  const tint = useImageColor(p.image);
  return (
    <Link href={`/playlist/${p.id}`} className="group text-left">
      <div
        className="relative overflow-hidden rounded-lg transition-all duration-300 group-hover:shadow-xl group-active:shadow-xl"
        style={{
          aspectRatio: "1.6 / 1",
          background: "linear-gradient(180deg, #1c1c20 0%, #141418 50%, #1a1710 100%)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06), inset 0 -1px 0 rgba(0,0,0,0.4), 0 2px 12px rgba(0,0,0,0.5)",
          border: "1px solid rgba(255,255,255,0.05)",
        }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: `repeating-linear-gradient(45deg, transparent 0px, transparent 2px, rgba(255,255,255,0.012) 2px, rgba(255,255,255,0.012) 3px), repeating-linear-gradient(-45deg, transparent 0px, transparent 2px, rgba(255,255,255,0.012) 2px, rgba(255,255,255,0.012) 3px)`,
            backgroundSize: "6px 6px",
          }}
        />
        {[
          { top: "5%", left: "5%" },
          { top: "5%", right: "5%" },
          { bottom: "5%", left: "5%" },
          { bottom: "5%", right: "5%" },
        ].map((pos, i) => (
          <div key={i} className="absolute h-[4%] w-[2.5%] rounded-full z-10" style={{ ...pos, background: "radial-gradient(circle, #0d0d0d 30%, #2a2a2e 60%, #1a1a1e 100%)", boxShadow: "inset 0 1px 2px rgba(0,0,0,0.9), 0 0.5px 0 rgba(255,255,255,0.08)" }}>
            <div className="absolute top-1/2 left-[22%] right-[22%] h-px bg-[#333] -translate-y-1/2" />
            <div className="absolute left-1/2 top-[22%] bottom-[22%] w-px bg-[#333] -translate-x-1/2" />
          </div>
        ))}
        <div
          className="absolute z-10 overflow-hidden"
          style={{
            top: "6%", left: "10%", right: "10%", height: "30%",
            borderRadius: "3px",
            background: tint
              ? `linear-gradient(135deg, rgba(${tint}, 0.95) 0%, rgba(${tint}, 0.8) 50%, rgba(${tint}, 0.9) 100%)`
              : "linear-gradient(135deg, #6b4c9a 0%, #8b5fbf 50%, #6b4c9a 100%)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -1px 0 rgba(0,0,0,0.2), 0 1px 4px rgba(0,0,0,0.3)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: "repeating-linear-gradient(0deg, transparent 0px, transparent 2px, rgba(255,255,255,0.03) 2px, rgba(255,255,255,0.03) 3px)", backgroundSize: "100% 3px" }} />
          <div className="absolute inset-0 flex items-center px-[4%] gap-[3%]">
            <div className="shrink-0 overflow-hidden" style={{ width: "24%", height: "78%", borderRadius: "2px", border: "1px solid rgba(255,255,255,0.12)", boxShadow: "0 1px 3px rgba(0,0,0,0.4)" }}>
              {p.image ? (
                <img src={p.image} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full bg-black/30 flex items-center justify-center">
                  <ListMusic className="h-3 w-3 text-white/40" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[9px] font-bold text-white/90 truncate leading-tight drop-shadow-sm">{p.name}</p>
              <div className="flex items-center gap-1 mt-0.5">
                <div className="flex h-3 w-3 items-center justify-center rounded-full bg-[#1DB954] shadow-sm">
                  <svg className="h-2 w-2" viewBox="0 0 24 24" fill="white"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>
                </div>
                <span className="text-[7px] text-white/60 truncate">{p.owner}</span>
              </div>
            </div>
          </div>
        </div>
        <div
          className="absolute overflow-hidden"
          style={{
            top: "40%", left: "14%", right: "14%", height: "34%",
            borderRadius: "4px",
            background: "linear-gradient(180deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.03) 50%, rgba(255,255,255,0.05) 100%)",
            boxShadow: "inset 0 1px 4px rgba(0,0,0,0.6), inset 0 -0.5px 0 rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <div
            className="absolute rounded-full transition-transform duration-700 group-hover:rotate-[120deg] group-active:rotate-[120deg]"
            style={{ top: "8%", left: "5%", width: "40%", height: "84%" }}
          >
            <div className="absolute inset-[8%] rounded-full" style={{ background: "radial-gradient(circle, transparent 32%, #2a1a0a 33%, #3d2810 55%, #2a1a0a 56%, transparent 57%)", opacity: 0.7 }} />
            <div className="absolute inset-[24%] rounded-full" style={{ background: "radial-gradient(circle, #0a0a0a 20%, #1a1a1e 22%, #252528 45%, #1a1a1e 65%, #252528 85%, #1a1a1e 100%)", boxShadow: "0 0 4px rgba(0,0,0,0.5)" }}>
              <div className="absolute inset-[14%] rounded-full" style={{ background: "conic-gradient(from 0deg, transparent 0deg, #3a3a3e 3deg, transparent 6deg, transparent 57deg, #3a3a3e 60deg, transparent 63deg, transparent 117deg, #3a3a3e 120deg, transparent 123deg, transparent 177deg, #3a3a3e 180deg, transparent 183deg, transparent 237deg, #3a3a3e 240deg, transparent 243deg, transparent 297deg, #3a3a3e 300deg, transparent 303deg, transparent 360deg)" }} />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[16%] w-[16%] rounded-full bg-[#0a0a0a] ring-1 ring-white/[0.06]" />
            </div>
          </div>
          <div
            className="absolute rounded-full transition-transform duration-700 group-hover:-rotate-[120deg] group-active:-rotate-[120deg]"
            style={{ top: "8%", right: "5%", width: "40%", height: "84%" }}
          >
            <div className="absolute inset-[8%] rounded-full" style={{ background: "radial-gradient(circle, transparent 32%, #2a1a0a 33%, #3d2810 55%, #2a1a0a 56%, transparent 57%)", opacity: 0.7 }} />
            <div className="absolute inset-[24%] rounded-full" style={{ background: "radial-gradient(circle, #0a0a0a 20%, #1a1a1e 22%, #252528 45%, #1a1a1e 65%, #252528 85%, #1a1a1e 100%)", boxShadow: "0 0 4px rgba(0,0,0,0.5)" }}>
              <div className="absolute inset-[14%] rounded-full" style={{ background: "conic-gradient(from 0deg, transparent 0deg, #3a3a3e 3deg, transparent 6deg, transparent 57deg, #3a3a3e 60deg, transparent 63deg, transparent 117deg, #3a3a3e 120deg, transparent 123deg, transparent 177deg, #3a3a3e 180deg, transparent 183deg, transparent 237deg, #3a3a3e 240deg, transparent 243deg, transparent 297deg, #3a3a3e 300deg, transparent 303deg, transparent 360deg)" }} />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[16%] w-[16%] rounded-full bg-[#0a0a0a] ring-1 ring-white/[0.06]" />
            </div>
          </div>
        </div>
        <div className="absolute bottom-[8%] left-[25%] right-[25%] h-[6%]" style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.03) 20%, rgba(255,255,255,0.03) 80%, transparent)", borderRadius: "1px" }} />
      </div>
      <p className="mt-2 truncate text-sm font-medium tracking-tight transition-colors group-hover:text-accent group-active:text-accent">{p.name}</p>
      <p className="truncate text-xs text-muted">{p.owner}{p.totalTracks > 0 ? ` · ${p.totalTracks} ${p.totalTracks === 1 ? "track" : "tracks"}` : ""}</p>
    </Link>
  );
}

function DiscoverContent() {
  const searchParams = useSearchParams();
  const [discoverQuery, setDiscoverQuery] = useState(searchParams.get("q") ?? "");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searchArtists, setSearchArtists] = useState<Artist[]>([]);
  const [searchAlbums, setSearchAlbums] = useState<Album[]>([]);
  const [searchPlaylists, setSearchPlaylists] = useState<Playlist[]>([]);
  const [searchUsers, setSearchUsers] = useState<UserResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [requestLoading, setRequestLoading] = useState<Set<string>>(new Set());
  const [collections, setCollections] = useState<CollectionData[]>([]);
  const [collectionsLoading, setCollectionsLoading] = useState(true);
  const [openCollections, setOpenCollections] = useState<Set<string>>(new Set());
  const [hiddenCollections, setHiddenCollections] = useState<Set<string>>(new Set());
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    Promise.all([
      fetch("/api/collections").then((r) => r.json()),
      fetch("/api/preferences").then((r) => r.json()).catch(() => ({ preferences: {} })),
    ]).then(([colData, prefData]) => {
      setCollections(colData.collections ?? []);
      const hidden = prefData.preferences?.hiddenCollections as string[] | undefined;
      if (hidden) setHiddenCollections(new Set(hidden));
    }).catch(() => {}).finally(() => setCollectionsLoading(false));
  }, []);

  const toggleCollectionVisibility = (key: string) => {
    setHiddenCollections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      fetch("/api/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "hiddenCollections", value: Array.from(next) }),
      }).catch(() => {});
      return next;
    });
  };

  useEffect(() => {
    clearTimeout(searchTimeout.current);
    const q = discoverQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchArtists([]);
      setSearchAlbums([]);
      setSearchPlaylists([]);
      setSearchUsers([]);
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
        setSearchAlbums(music.albums ?? []);
        setSearchPlaylists(music.playlists ?? []);
        setSearchUsers(people.users ?? []);
      }).finally(() => setSearchLoading(false));
    }, 300);
    return () => clearTimeout(searchTimeout.current);
  }, [discoverQuery]);

  const sendRequest = async (userId: string) => {
    setRequestLoading((prev) => new Set(prev).add(userId));
    try {
      const res = await fetch("/api/friends/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        setSearchUsers((prev) => prev.map((u) =>
          u.id === userId ? { ...u, friendship: { status: "pending", direction: "sent" as const } } : u
        ));
      }
    } catch {}
    setRequestLoading((prev) => { const next = new Set(prev); next.delete(userId); return next; });
  };

  return (
    <AppShell>
      <div className="p-5 sm:p-8">
        <div className="mb-8">
          <div className="relative max-w-lg">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted pointer-events-none" />
            <input
              type="text"
              placeholder="Search artists, albums, songs, playlists, people..."
              value={discoverQuery}
              onChange={(e) => setDiscoverQuery(e.target.value)}
              className="w-full rounded-xl ring-1 ring-border bg-surface/80 py-2.5 pl-10 pr-10 text-sm text-foreground placeholder:text-muted outline-none transition-all focus:ring-accent"
            />
            {discoverQuery && (
              <button
                onClick={() => setDiscoverQuery("")}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground active:text-foreground transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {discoverQuery.trim() ? (
          <div>
            {searchLoading ? (
              <div className="flex justify-center py-12">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-muted border-t-accent" />
              </div>
            ) : searchResults.length === 0 && searchArtists.length === 0 && searchAlbums.length === 0 && searchPlaylists.length === 0 && searchUsers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                <Search className="h-10 w-10 mb-3 opacity-30" />
                <p className="text-sm">No results for &ldquo;{discoverQuery}&rdquo;</p>
              </div>
            ) : (
              <div className="flex flex-col gap-10">
                {searchArtists.length > 0 && (
                  <div>
                    <h3 className="flex items-center gap-2 text-xs font-semibold text-muted uppercase tracking-widest mb-4">
                      <span className="h-1 w-1 rounded-full bg-accent" />
                      Artists
                    </h3>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {searchArtists.map((a) => (
                        <EntityLink
                          key={a.id}
                          artist={a.name}
                          spotifyId={a.id}
                          type="artist"
                          className="group flex flex-col items-center gap-2.5 rounded-xl p-3 transition-all hover:bg-surface/80 active:bg-surface/80 text-left"
                        >
                          {a.image ? (
                            <img src={a.image} alt="" className="h-24 w-24 rounded-full object-cover shadow-md ring-1 ring-white/5" />
                          ) : (
                            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-surface ring-1 ring-border text-muted shadow-md">
                              <User className="h-10 w-10 opacity-40" />
                            </div>
                          )}
                          <p className="truncate text-sm font-medium text-center w-full transition-colors group-hover:text-accent group-active:text-accent">{a.name}</p>
                          {a.genres.length > 0 && (
                            <p className="truncate text-xs text-muted text-center w-full">{a.genres.join(", ")}</p>
                          )}
                        </EntityLink>
                      ))}
                    </div>
                  </div>
                )}

                {searchUsers.length > 0 && (
                  <div>
                    <h3 className="flex items-center gap-2 text-xs font-semibold text-muted uppercase tracking-widest mb-4">
                      <span className="h-1 w-1 rounded-full bg-purple-400" />
                      People
                    </h3>
                    <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {searchUsers.map((u) => {
                        const isFriend = u.friendship?.status === "accepted";
                        const isPending = u.friendship?.status === "pending";
                        return (
                          <div key={u.id} className="group flex flex-col items-center">
                            <Link href={`/user/${u.id}`} className="flex flex-col items-center">
                              {/* Lanyard clip */}
                              <div className="relative z-10 h-3 w-8 rounded-b-md" style={{ background: "linear-gradient(180deg, #3f3f46 0%, #27272a 100%)", boxShadow: "0 1px 3px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.1)" }}>
                                <div className="absolute left-1/2 -translate-x-1/2 h-1.5 w-3 rounded-t-sm bg-[#52525b]" style={{ top: "-2px" }} />
                              </div>
                              {/* Strap */}
                              <div className="w-[3px] h-4" style={{ background: "linear-gradient(180deg, rgba(168,85,247,0.7), rgba(168,85,247,0.5))" }} />
                              {/* Badge */}
                              <div
                                className="relative w-[120px] rounded-xl overflow-hidden transition-all duration-300 group-hover:shadow-purple-500/25 group-active:shadow-purple-500/25"
                                style={{
                                  background: "linear-gradient(170deg, #1e1726 0%, #15121c 50%, #1a1424 100%)",
                                  boxShadow: "0 0 0 1px rgba(168,85,247,0.15), 0 4px 16px rgba(0,0,0,0.5)",
                                  border: "1px solid rgba(168,85,247,0.1)",
                                }}
                              >
                                <div className="h-5 w-full flex items-center justify-center" style={{ background: "linear-gradient(135deg, rgba(168,85,247,0.3) 0%, rgba(139,92,246,0.2) 100%)" }}>
                                  <p className="text-[7px] font-bold uppercase tracking-[0.15em] text-purple-300/70">qr8ed</p>
                                </div>
                                <div className="flex justify-center mt-2.5 mb-2">
                                  <div className="h-[60px] w-[60px] overflow-hidden rounded-lg" style={{ boxShadow: "0 2px 8px rgba(0,0,0,0.4), inset 0 0 0 1px rgba(255,255,255,0.06)" }}>
                                    {u.image ? (
                                      <img src={u.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110 group-active:scale-110" referrerPolicy="no-referrer" />
                                    ) : (
                                      <div className="flex h-full w-full items-center justify-center bg-purple-950/50">
                                        <User className="h-7 w-7 text-purple-400/50" />
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="px-2 pb-1.5 text-center">
                                  <p className="truncate text-[11px] font-semibold text-foreground/90 transition-colors group-hover:text-purple-300 group-active:text-purple-300">{u.name ?? "Unknown"}</p>
                                </div>
                                <div className="h-3.5 mx-3 mb-2 rounded-sm flex items-center justify-center gap-px overflow-hidden opacity-30">
                                  {Array.from({ length: 18 }).map((_, i) => (
                                    <div key={i} className="h-full bg-purple-400/60" style={{ width: i % 3 === 0 ? "2px" : "1px" }} />
                                  ))}
                                </div>
                              </div>
                            </Link>
                            {/* Friendship action below badge */}
                            <div className="mt-2">
                              {isFriend ? (
                                <Link href={`/user/${u.id}`} className="flex items-center gap-1 text-[11px] text-green-400">
                                  <Check className="h-3 w-3" />
                                  Friends
                                </Link>
                              ) : isPending && u.friendship?.direction === "sent" ? (
                                <span className="flex items-center gap-1 text-[11px] text-muted">
                                  <Clock className="h-3 w-3" />
                                  Sent
                                </span>
                              ) : isPending && u.friendship?.direction === "received" ? (
                                <Link href={`/user/${u.id}`} className="rounded-lg bg-purple-500 px-3 py-1.5 text-[11px] font-medium text-white hover:opacity-90 active:opacity-90 press">
                                  View request
                                </Link>
                              ) : (
                                <button
                                  onClick={() => sendRequest(u.id)}
                                  disabled={requestLoading.has(u.id)}
                                  className="flex items-center gap-1 rounded-full ring-1 ring-purple-400/50 px-3 py-1 text-[11px] font-medium text-purple-400 hover:bg-purple-400/10 active:bg-purple-400/10 disabled:opacity-50 press"
                                >
                                  <UserPlus className="h-3 w-3" />
                                  Add
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {searchAlbums.length > 0 && (
                  <div>
                    <h3 className="flex items-center gap-2 text-xs font-semibold text-muted uppercase tracking-widest mb-4">
                      <span className="h-1 w-1 rounded-full bg-accent" />
                      Albums
                    </h3>
                    <div className="grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {searchAlbums.map((a) => (
                        <EntityLink
                          key={a.id}
                          artist={a.artist}
                          album={a.name}
                          spotifyId={a.id}
                          type="album"
                          className="group/sleeve text-left"
                        >
                          <div className="relative aspect-square pr-4">
                            <div
                              className="absolute top-0 left-3 h-full w-full rounded-full shadow-xl transition-all duration-500 ease-out group-hover/sleeve:left-[40%] group-active/sleeve:left-[40%]"
                              style={{
                                background: `
                                  radial-gradient(circle at center, transparent 28%, #1a1a1d 28.5%, transparent 29%, transparent 36%, #1a1a1d 36.5%, transparent 37%,
                                  transparent 48%, #1a1a1d 48.5%, transparent 49%, transparent 62%, #1a1a1d 62.5%, transparent 63%,
                                  transparent 78%, #1a1a1d 78.5%, transparent 79%, transparent 93%, #1a1a1d 93.5%, transparent 94%),
                                  radial-gradient(circle at center, #111113 27%, #0d0d0f 100%)
                                `,
                              }}
                            >
                              <div className="absolute inset-0 flex items-center justify-center">
                                <div className="h-[38%] w-[38%] rounded-full overflow-hidden ring-2 ring-white/10 shadow-inner">
                                  {a.image ? (
                                    <img src={a.image} alt="" className="h-full w-full object-cover" />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center bg-surface">
                                      <Music className="h-5 w-5 text-muted" />
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-background ring-1 ring-white/20" />
                            </div>
                            <div className="relative h-full w-full rounded-lg overflow-hidden ring-1 ring-border shadow-xl z-10">
                              {a.image ? (
                                <img src={a.image} alt="" className="h-full w-full object-cover" />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center bg-surface text-muted">
                                  <Music className="h-10 w-10 opacity-40" />
                                </div>
                              )}
                            </div>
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
                    <h3 className="flex items-center gap-2 text-xs font-semibold text-muted uppercase tracking-widest mb-4">
                      <span className="h-1 w-1 rounded-full bg-accent" />
                      Songs
                    </h3>
                    <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {searchResults.map((t) => (
                        <EntityLink
                          key={t.id}
                          track={t.name}
                          artist={t.artist}
                          album={t.album}
                          type="track"
                          className="group text-center"
                        >
                          <div className="relative mx-auto aspect-square">
                            <div
                              className="h-full w-full rounded-full transition-transform duration-700 group-hover:rotate-[30deg] group-active:rotate-[30deg]"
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
                              <div className="absolute inset-0 flex items-center justify-center">
                                <div className="h-[42%] w-[42%] rounded-full overflow-hidden ring-2 ring-[#2a2a2e] shadow-inner">
                                  {t.image ? (
                                    <img src={t.image} alt="" className="h-full w-full object-cover" />
                                  ) : (
                                    <div className="h-full w-full bg-surface flex items-center justify-center">
                                      <Music className="h-6 w-6 text-muted" />
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-background ring-1 ring-[#2a2a2e]" />
                            </div>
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
                    <h3 className="flex items-center gap-2 text-xs font-semibold text-muted uppercase tracking-widest mb-4">
                      <span className="h-1 w-1 rounded-full bg-accent" />
                      Playlists
                    </h3>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {searchPlaylists.map((p) => (
                        <SearchPlaylistCassette key={p.id} playlist={p} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : collectionsLoading ? (
          <div className="flex justify-center py-16">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-muted border-t-accent" />
          </div>
        ) : collections.length > 0 ? (
          <div className="flex flex-col gap-6">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {collections.map((c) => {
                const isHidden = hiddenCollections.has(c.key);
                const isEmpty = c.empty;
                return (
                  <div key={c.key} className="relative">
                    <div
                      className={`cursor-pointer transition-opacity duration-300 ${isHidden ? "opacity-30 grayscale" : ""} ${isEmpty && !isHidden ? "opacity-50" : ""}`}
                      onClick={() => {
                        if (isHidden || isEmpty) return;
                        setOpenCollections((prev) => { const next = new Set(prev); if (next.has(c.key)) next.delete(c.key); else next.add(c.key); return next; });
                      }}
                    >
                      <CollectionCard title={c.title} description={c.description} items={c.items} collectionKey={c.key} />
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); toggleCollectionVisibility(c.key); }}
                      className={`absolute top-2 right-2 z-30 p-1.5 rounded-lg transition-all ${isHidden ? "bg-purple-500/20 text-purple-400" : "bg-black/50 text-white/60 hover:text-white active:text-white"}`}
                      title={isHidden ? "Show collection" : "Hide collection"}
                    >
                      {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                    {isEmpty && !isHidden && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <p className="text-[10px] text-muted bg-background/80 px-2 py-1 rounded-md">No data yet</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {collections.filter((c) => openCollections.has(c.key) && !hiddenCollections.has(c.key) && c.items.length > 0).map((c) => (
              <CollectionRow key={c.key} title={c.title} description={c.description} items={c.items} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-muted">
            <Search className="h-14 w-14 mb-4 opacity-25" />
            <p className="text-sm font-medium tracking-tight">Search for artists, albums, songs, playlists, and people</p>
            <p className="text-xs mt-1 text-muted-foreground">Start typing to discover music and find friends</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
