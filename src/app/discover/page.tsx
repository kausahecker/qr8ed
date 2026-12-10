"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search, X, Music, User, UserPlus, Check, Clock } from "lucide-react";
import AppShell from "@/components/app-shell";
import EntityLink from "@/components/entity-link";
import CollectionRow from "@/components/collection-row";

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

type UserResult = {
  id: string; name: string | null; image: string | null;
  friendship: { status: string; direction: "sent" | "received" } | null;
};

type CollectionData = {
  key: string;
  title: string;
  description: string;
  entityTypes: string[];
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

function DiscoverContent() {
  const searchParams = useSearchParams();
  const [discoverQuery, setDiscoverQuery] = useState(searchParams.get("q") ?? "");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searchArtists, setSearchArtists] = useState<Artist[]>([]);
  const [searchAlbums, setSearchAlbums] = useState<Album[]>([]);
  const [searchUsers, setSearchUsers] = useState<UserResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [requestLoading, setRequestLoading] = useState<Set<string>>(new Set());
  const [collections, setCollections] = useState<CollectionData[]>([]);
  const [collectionsLoading, setCollectionsLoading] = useState(true);
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    fetch("/api/collections")
      .then((r) => r.json())
      .then((d) => setCollections(d.collections ?? []))
      .catch(() => {})
      .finally(() => setCollectionsLoading(false));
  }, []);

  useEffect(() => {
    clearTimeout(searchTimeout.current);
    const q = discoverQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchArtists([]);
      setSearchAlbums([]);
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
              placeholder="Search artists, albums, songs, people..."
              value={discoverQuery}
              onChange={(e) => setDiscoverQuery(e.target.value)}
              className="w-full rounded-xl ring-1 ring-border bg-surface py-2.5 pl-10 pr-10 text-sm text-foreground placeholder:text-muted outline-none transition-all focus:ring-accent"
            />
            {discoverQuery && (
              <button
                onClick={() => setDiscoverQuery("")}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground transition-colors"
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
            ) : searchResults.length === 0 && searchArtists.length === 0 && searchAlbums.length === 0 && searchUsers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-muted">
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
                          className="group flex flex-col items-center gap-2.5 rounded-xl p-3 transition-all hover:bg-surface/80 text-left"
                        >
                          {a.image ? (
                            <img src={a.image} alt="" className="h-24 w-24 rounded-full object-cover shadow-md ring-1 ring-white/5" />
                          ) : (
                            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-surface ring-1 ring-border text-muted shadow-md">
                              <User className="h-10 w-10 opacity-40" />
                            </div>
                          )}
                          <p className="truncate text-sm font-medium text-center w-full transition-colors group-hover:text-accent">{a.name}</p>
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
                    <div className="flex flex-col gap-0.5">
                      {searchUsers.map((u) => {
                        const isFriend = u.friendship?.status === "accepted";
                        const isPending = u.friendship?.status === "pending";
                        return (
                          <div key={u.id} className="flex items-center gap-3 rounded-lg p-2.5 transition-all hover:bg-surface-hover">
                            <Link href={`/user/${u.id}`} className="flex items-center gap-3 min-w-0 flex-1">
                              {u.image ? (
                                <img src={u.image} alt="" className="h-10 w-10 rounded-full ring-1 ring-border shrink-0" referrerPolicy="no-referrer" />
                              ) : (
                                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface ring-1 ring-border text-muted shrink-0">
                                  <User className="h-5 w-5 opacity-40" />
                                </div>
                              )}
                              <p className="truncate text-sm font-medium">{u.name ?? "Unknown"}</p>
                            </Link>
                            {isFriend ? (
                              <Link href={`/user/${u.id}`} className="flex items-center gap-1 text-[11px] text-accent shrink-0">
                                <Check className="h-3 w-3" />
                                Friends
                              </Link>
                            ) : isPending && u.friendship?.direction === "sent" ? (
                              <span className="flex items-center gap-1 text-[11px] text-muted shrink-0">
                                <Clock className="h-3 w-3" />
                                Sent
                              </span>
                            ) : isPending && u.friendship?.direction === "received" ? (
                              <Link href={`/user/${u.id}`} className="rounded-lg bg-accent px-3 py-1.5 text-[11px] font-medium text-white hover:opacity-90 shrink-0">
                                View request
                              </Link>
                            ) : (
                              <button
                                onClick={() => sendRequest(u.id)}
                                disabled={requestLoading.has(u.id)}
                                className="flex items-center gap-1 rounded-lg ring-1 ring-accent/50 px-3 py-1.5 text-[11px] font-medium text-accent hover:bg-accent/10 disabled:opacity-50 shrink-0"
                              >
                                <UserPlus className="h-3 w-3" />
                                Add
                              </button>
                            )}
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
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {searchAlbums.map((a) => (
                        <EntityLink
                          key={a.id}
                          artist={a.artist}
                          album={a.name}
                          spotifyId={a.id}
                          type="album"
                          className="group text-left"
                        >
                          <div className="aspect-square overflow-hidden rounded-xl bg-surface ring-1 ring-border shadow-md transition-all duration-200 group-hover:ring-accent/30 group-hover:shadow-lg">
                            {a.image ? (
                              <img src={a.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-muted">
                                <Music className="h-10 w-10 opacity-40" />
                              </div>
                            )}
                          </div>
                          <p className="mt-2 truncate text-sm font-medium transition-colors group-hover:text-accent">{a.name}</p>
                          <p className="truncate text-xs text-muted">{a.artist} &middot; {a.releaseDate?.slice(0, 4)} &middot; {a.type}</p>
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
                    <div className="flex flex-col gap-0.5">
                      {searchResults.map((t) => (
                        <EntityLink
                          key={t.id}
                          track={t.name}
                          artist={t.artist}
                          album={t.album}
                          type="track"
                          className="group flex items-center gap-3 rounded-lg p-2.5 transition-all hover:bg-surface-hover"
                        >
                          {t.image ? (
                            <img src={t.image} alt="" className="h-10 w-10 rounded-md shrink-0 ring-1 ring-white/5" />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-surface ring-1 ring-border text-muted shrink-0">
                              <Music className="h-5 w-5 opacity-40" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium transition-colors group-hover:text-accent">{t.name}</p>
                            <p className="truncate text-xs text-muted">{t.artist} &middot; {t.album}</p>
                          </div>
                          <span className="shrink-0 text-xs text-muted font-mono tabular-nums">
                            {Math.floor(t.duration_ms / 60000)}:{String(Math.floor((t.duration_ms % 60000) / 1000)).padStart(2, "0")}
                          </span>
                        </EntityLink>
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
          <div className="flex flex-col gap-10">
            {collections.map((c) => (
              <CollectionRow key={c.key} title={c.title} description={c.description} items={c.items} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-muted">
            <Search className="h-14 w-14 mb-4 opacity-30" />
            <p className="text-sm font-medium">Search for artists, albums, songs, and people</p>
            <p className="text-xs mt-1 text-muted-foreground">Start typing to discover music and find friends</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
