"use client";

import { useEffect, useRef, useState } from "react";
import AppShell, { SpotifyIcon } from "@/components/app-shell";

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

export default function DiscoverPage() {
  const [discoverQuery, setDiscoverQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searchArtists, setSearchArtists] = useState<Artist[]>([]);
  const [searchAlbums, setSearchAlbums] = useState<Album[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [recommendations, setRecommendations] = useState<Track[]>([]);
  const [recsLoading, setRecsLoading] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [drilldown, setDrilldown] = useState<{ type: "artist" | "album"; name: string; image?: string; tracks: Track[] } | null>(null);
  const [drilldownLoading, setDrilldownLoading] = useState(false);
  const recsLoaded = useRef(false);

  useEffect(() => {
    if (recsLoaded.current) return;
    recsLoaded.current = true;
    setRecsLoading(true);
    fetch("/api/spotify/recommendations")
      .then((r) => r.json())
      .then((d) => setRecommendations(d.tracks ?? []))
      .catch(() => {})
      .finally(() => setRecsLoading(false));
  }, []);

  useEffect(() => {
    clearTimeout(searchTimeout.current);
    setDrilldown(null);
    const q = discoverQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchArtists([]);
      setSearchAlbums([]);
      return;
    }
    setSearchLoading(true);
    searchTimeout.current = setTimeout(() => {
      fetch(`/api/spotify/search?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((d) => {
          setSearchResults(d.tracks ?? []);
          setSearchArtists(d.artists ?? []);
          setSearchAlbums(d.albums ?? []);
        })
        .catch(() => {
          setSearchResults([]);
          setSearchArtists([]);
          setSearchAlbums([]);
        })
        .finally(() => setSearchLoading(false));
    }, 300);
    return () => clearTimeout(searchTimeout.current);
  }, [discoverQuery]);

  return (
    <AppShell>
      {() => (
        <div className="p-4 sm:p-6">
          {/* Search */}
          <div className="mb-6">
            <div className="relative max-w-md">
              <svg
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted pointer-events-none"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
              <input
                type="text"
                placeholder="Search artists, albums, songs..."
                value={discoverQuery}
                onChange={(e) => setDiscoverQuery(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface py-2 pl-9 pr-9 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-accent"
              />
              {discoverQuery && (
                <button
                  onClick={() => setDiscoverQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Search results */}
          {discoverQuery.trim() ? (
            <div>
              {searchLoading ? (
                <div className="flex justify-center py-8">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
                </div>
              ) : searchResults.length === 0 && searchArtists.length === 0 && searchAlbums.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted">
                  <p className="text-sm">No results for &ldquo;{discoverQuery}&rdquo;</p>
                </div>
              ) : (
                <div className="flex flex-col gap-8">
                  {drilldown ? (
                    <div>
                      <button onClick={() => setDrilldown(null)} className="mb-4 flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-foreground">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" /></svg>
                        Back to results
                      </button>
                      <div className="mb-4 flex items-center gap-4">
                        {drilldown.image ? (
                          <img src={drilldown.image} alt="" className={`h-20 w-20 shadow-lg object-cover ${drilldown.type === "artist" ? "rounded-full" : "rounded-lg"}`} />
                        ) : (
                          <div className={`flex h-20 w-20 items-center justify-center bg-surface text-muted shadow-lg ${drilldown.type === "artist" ? "rounded-full" : "rounded-lg"}`}>
                            <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" /></svg>
                          </div>
                        )}
                        <div>
                          <p className="text-xs text-muted uppercase tracking-wider">{drilldown.type === "artist" ? "Top Tracks" : "Album"}</p>
                          <h3 className="text-xl font-bold">{drilldown.name}</h3>
                          <p className="text-xs text-muted">{drilldown.tracks.length} song{drilldown.tracks.length !== 1 && "s"}</p>
                        </div>
                      </div>
                      {drilldownLoading ? (
                        <div className="flex justify-center py-8">
                          <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
                        </div>
                      ) : drilldown.tracks.length === 0 ? (
                        <p className="py-6 text-center text-sm text-muted">No tracks found</p>
                      ) : (
                        <div className="flex flex-col gap-0.5">
                          {drilldown.tracks.map((t) => (
                            <a key={t.id} href={t.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface-hover">
                              {t.image ? (
                                <img src={t.image} alt="" className="h-10 w-10 rounded shrink-0" />
                              ) : (
                                <div className="flex h-10 w-10 items-center justify-center rounded bg-surface text-muted shrink-0">
                                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" /></svg>
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium group-hover:text-accent">{t.name}</p>
                                <p className="truncate text-xs text-muted">{t.artist} &middot; {t.album}</p>
                              </div>
                              <span className="shrink-0 text-xs text-muted">
                                {Math.floor(t.duration_ms / 60000)}:{String(Math.floor((t.duration_ms % 60000) / 1000)).padStart(2, "0")}
                              </span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                  <>
                  {/* Artists */}
                  {searchArtists.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">Artists</h3>
                      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                        {searchArtists.map((a) => (
                          <button
                            key={a.id}
                            onClick={() => {
                              setDrilldown({ type: "artist", name: a.name, image: a.image, tracks: [] });
                              setDrilldownLoading(true);
                              fetch(`/api/spotify/artists/${a.id}/top-tracks`)
                                .then((r) => r.json())
                                .then((d) => setDrilldown({ type: "artist", name: a.name, image: a.image, tracks: d.tracks ?? [] }))
                                .catch(() => setDrilldown({ type: "artist", name: a.name, image: a.image, tracks: [] }))
                                .finally(() => setDrilldownLoading(false));
                            }}
                            className="group flex flex-col items-center gap-2 rounded-lg p-3 transition-colors hover:bg-surface-hover text-left"
                          >
                            {a.image ? (
                              <img src={a.image} alt="" className="h-24 w-24 rounded-full object-cover shadow-md" />
                            ) : (
                              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-surface text-muted shadow-md">
                                <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                                </svg>
                              </div>
                            )}
                            <p className="truncate text-sm font-medium text-center w-full group-hover:text-accent">{a.name}</p>
                            {a.genres.length > 0 && (
                              <p className="truncate text-xs text-muted text-center w-full">{a.genres.join(", ")}</p>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Albums */}
                  {searchAlbums.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">Albums</h3>
                      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                        {searchAlbums.map((a) => (
                          <button
                            key={a.id}
                            onClick={() => {
                              setDrilldown({ type: "album", name: a.name, image: a.image, tracks: [] });
                              setDrilldownLoading(true);
                              fetch(`/api/spotify/albums/${a.id}/tracks`)
                                .then((r) => r.json())
                                .then((d) => setDrilldown({ type: "album", name: a.name, image: a.image ?? d.album?.image, tracks: d.tracks ?? [] }))
                                .catch(() => setDrilldown({ type: "album", name: a.name, image: a.image, tracks: [] }))
                                .finally(() => setDrilldownLoading(false));
                            }}
                            className="group text-left"
                          >
                            <div className="aspect-square overflow-hidden rounded-lg bg-surface shadow-md">
                              {a.image ? (
                                <img src={a.image} alt="" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105" />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-muted">
                                  <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
                                  </svg>
                                </div>
                              )}
                            </div>
                            <p className="mt-2 truncate text-sm font-medium group-hover:text-accent">{a.name}</p>
                            <p className="truncate text-xs text-muted">{a.artist} &middot; {a.releaseDate?.slice(0, 4)} &middot; {a.type}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Songs */}
                  {searchResults.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">Songs</h3>
                      <div className="flex flex-col gap-0.5">
                        {searchResults.map((t) => (
                          <a
                            key={t.id}
                            href={t.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface-hover"
                          >
                            {t.image ? (
                              <img src={t.image} alt="" className="h-10 w-10 rounded shrink-0" />
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center rounded bg-surface text-muted shrink-0">
                                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
                                </svg>
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium group-hover:text-accent">{t.name}</p>
                              <p className="truncate text-xs text-muted">{t.artist} &middot; {t.album}</p>
                            </div>
                            <span className="shrink-0 text-xs text-muted">
                              {Math.floor(t.duration_ms / 60000)}:{String(Math.floor((t.duration_ms % 60000) / 1000)).padStart(2, "0")}
                            </span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                  </>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* Recommendations */
            <div>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold">Recommended for you</h2>
                <button
                  onClick={() => {
                    setRecommendations([]);
                    setRecsLoading(true);
                    fetch("/api/spotify/recommendations")
                      .then((r) => r.json())
                      .then((d) => setRecommendations(d.tracks ?? []))
                      .catch(() => {})
                      .finally(() => setRecsLoading(false));
                  }}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
                >
                  Refresh
                </button>
              </div>
              {recsLoading ? (
                <div className="flex justify-center py-8">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
                </div>
              ) : recommendations.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted">
                  <p className="text-sm">Listen to more music so we can recommend tracks</p>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  {recommendations.map((t) => (
                    <a
                      key={t.id}
                      href={t.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface-hover"
                    >
                      {t.image ? (
                        <img src={t.image} alt="" className="h-10 w-10 rounded" />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded bg-surface text-muted">
                          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
                          </svg>
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium group-hover:text-accent">{t.name}</p>
                        <p className="truncate text-xs text-muted">{t.artist} &middot; {t.album}</p>
                      </div>
                      <span className="shrink-0 text-xs text-muted">
                        {Math.floor(t.duration_ms / 60000)}:{String(Math.floor((t.duration_ms % 60000) / 1000)).padStart(2, "0")}
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
