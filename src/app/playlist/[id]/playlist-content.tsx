"use client";

import { useSession, signOut } from "next-auth/react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useCallback } from "react";
import Sidebar from "@/components/sidebar";

type PlaylistInfo = {
  id: string;
  name: string;
  description?: string;
  image?: string;
  owner: string;
  url?: string;
  followers: number;
  source?: string;
};

type Track = {
  id: string;
  name: string;
  artists: string;
  album: string;
  image?: string;
  duration_ms: number;
  url?: string;
  added_at?: string;
  spotifyId?: string;
};

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 200);
}

function formatDuration(ms: number) {
  const mins = Math.floor(ms / 60000);
  const secs = Math.floor((ms % 60000) / 1000);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export default function PlaylistContent() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const source = searchParams.get("source") || "spotify";


  const { data: session, status } = useSession();
  const [playlist, setPlaylist] = useState<PlaylistInfo | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [trackTotal, setTrackTotal] = useState(0);
  const [tracksAvailable, setTracksAvailable] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const trackOffset = useRef(0);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Add track search state
  const [showAddTrack, setShowAddTrack] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);
  const [addingTrack, setAddingTrack] = useState<string | null>(null);
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [resolvedSource, setResolvedSource] = useState(source);
  const isCustomResolved = resolvedSource !== "spotify";

  const [editingName, setEditingName] = useState(false);
  const [editingDesc, setEditingDesc] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftDesc, setDraftDesc] = useState("");
  const imageInputRef = useRef<HTMLInputElement>(null);

  const saveField = async (field: string, value: string) => {
    await fetch(`/api/playlists/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: value }),
    });
  };

  const handleNameSave = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== playlist?.name) {
      setPlaylist((p) => p ? { ...p, name: trimmed } : p);
      saveField("name", trimmed);
    }
    setEditingName(false);
  };

  const handleDescSave = () => {
    const trimmed = draftDesc.trim();
    if (trimmed !== (playlist?.description ?? "")) {
      setPlaylist((p) => p ? { ...p, description: trimmed || undefined } : p);
      saveField("description", trimmed);
    }
    setEditingDesc(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setPlaylist((p) => p ? { ...p, image: dataUrl } : p);
      saveField("image", dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const loadCustomPlaylist = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/playlists/${id}`);
      if (!res.ok) {
        if (res.status === 404) {
          setResolvedSource("spotify");
          return;
        }
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Error ${res.status}`);
      }
      const d = await res.json();
      setPlaylist({ ...d.playlist, source: d.playlist.source, followers: 0 });
      setTracks(d.tracks ?? []);
      setTrackTotal(d.total ?? 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load playlist");
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadMore = useRef<() => void>(() => {});
  loadMore.current = () => {
    if (loading || isCustomResolved) return;
    if (trackTotal > 0 && trackOffset.current >= trackTotal) return;
    setLoading(true);
    const off = trackOffset.current;
    fetch(`/api/spotify/playlists/${id}?offset=${off}&limit=50`)
      .then(async (r) => {
        if (!r.ok) {
          const body = await r.json().catch(() => ({}));
          const detail = body.detail || body.error || "";
          throw new Error(detail ? `API error ${r.status}: ${detail}` : `API error ${r.status}`);
        }
        return r.json();
      })
      .then((d) => {
        if (d.playlist) setPlaylist(d.playlist);
        if (d.tracksAvailable === false) {
          setTracksAvailable(false);
          setTrackTotal(d.total);
          return;
        }
        const incoming = d.tracks as Track[];
        trackOffset.current = off + incoming.length;
        setTracks((prev) => [...prev, ...incoming]);
        setTrackTotal(d.total);
      })
      .catch((e) => setError(e.message ?? "Failed to load playlist"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (isCustomResolved) {
      loadCustomPlaylist();
    } else {
      loadMore.current();
    }
  }, [id, isCustomResolved, loadCustomPlaylist]);

  useEffect(() => {
    if (isCustomResolved) return;
    const el = sentinel.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore.current();
      },
      { rootMargin: "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [tracks.length, trackTotal, isCustomResolved]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    searchTimeout.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/spotify/search?q=${encodeURIComponent(query)}`);
        const data = await res.json();
        setSearchResults(
          (data.tracks ?? []).map((t: { id: string; name: string; artist: string; album: string; image?: string; duration_ms: number; url?: string }) => ({
            id: t.id,
            name: t.name,
            artists: t.artist,
            album: t.album,
            image: t.image,
            duration_ms: t.duration_ms,
            url: t.url,
            spotifyId: t.id,
          }))
        );
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
  };

  const handleAddTrack = async (track: Track) => {
    setAddingTrack(track.id);
    try {
      await fetch(`/api/playlists/${id}/tracks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tracks: [{
            trackName: track.name,
            artist: track.artists,
            album: track.album,
            image: track.image,
            duration: track.duration_ms,
            spotifyId: track.spotifyId,
            url: track.url,
          }],
        }),
      });
      setTracks((prev) => [...prev, track]);
      setTrackTotal((prev) => prev + 1);
    } finally {
      setAddingTrack(null);
    }
  };

  const handleRemoveTrack = async (trackId: string) => {
    setTracks((prev) => prev.filter((t) => t.id !== trackId));
    setTrackTotal((prev) => prev - 1);
    await fetch(`/api/playlists/${id}/tracks`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackId }),
    });
  };

  if (status === "loading") {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
      </div>
    );
  }

  if (!session) { redirect("/login"); }

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <p className="text-sm text-muted">{error}</p>
        <div className="flex gap-2">
          <Link href="/library" className="rounded-lg px-4 py-2 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground">Go back</Link>
          <button onClick={() => { setError(null); isCustomResolved ? loadCustomPlaylist() : loadMore.current(); }} className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90">Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col h-full">
      <header className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-6 shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface-hover hover:text-foreground sm:hidden">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" /></svg>
          </button>
          <Link href="/library" className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface-hover hover:text-foreground">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" /></svg>
          </Link>
          <h1 className="text-lg font-semibold sm:text-xl truncate">{playlist?.name ?? "Playlist"}</h1>
        </div>
        <div className="flex items-center gap-3">
          {session.user?.image && <img src={session.user.image} alt="" className="h-8 w-8 rounded-full" referrerPolicy="no-referrer" />}
          <span className="hidden text-sm text-muted sm:block">{session.user?.name}</span>
          <button onClick={() => signOut()} className="rounded-md px-3 py-1.5 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground">Sign out</button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

        <main className="flex-1 overflow-y-auto">
          {playlist && (
            <div className="flex items-end gap-5 p-4 sm:p-6 pb-4">
              <div className="shrink-0 relative group/img">
                {playlist.image ? (
                  <img src={playlist.image} alt="" className="h-32 w-32 rounded-lg shadow-lg sm:h-48 sm:w-48 object-cover" />
                ) : (
                  <div className="flex h-32 w-32 items-center justify-center rounded-lg bg-surface shadow-lg sm:h-48 sm:w-48">
                    <svg className="h-12 w-12 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" /></svg>
                  </div>
                )}
                {isCustomResolved && (
                  <>
                    <button
                      onClick={() => imageInputRef.current?.click()}
                      className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/50 opacity-0 group-hover/img:opacity-100 transition-opacity cursor-pointer"
                    >
                      <div className="flex flex-col items-center gap-1 text-white">
                        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" /><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" /></svg>
                        <span className="text-xs font-medium">Change image</span>
                      </div>
                    </button>
                    <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                  </>
                )}
              </div>

              <div className="min-w-0 flex-1 pb-1">
                <p className="text-xs text-muted uppercase tracking-wider mb-1">Playlist</p>
                {isCustomResolved && editingName ? (
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={handleNameSave}
                    onKeyDown={(e) => { if (e.key === "Enter") handleNameSave(); if (e.key === "Escape") setEditingName(false); }}
                    autoFocus
                    className="text-2xl font-bold sm:text-4xl bg-transparent border-b border-accent outline-none w-full text-foreground"
                  />
                ) : (
                  <h2
                    className={`text-2xl font-bold sm:text-4xl truncate ${isCustomResolved ? "cursor-pointer hover:opacity-70 transition-opacity" : ""}`}
                    onClick={() => { if (isCustomResolved) { setDraftName(playlist.name); setEditingName(true); } }}
                  >
                    {playlist.name}
                  </h2>
                )}
                {isCustomResolved && editingDesc ? (
                  <textarea
                    value={draftDesc}
                    onChange={(e) => setDraftDesc(e.target.value)}
                    onBlur={handleDescSave}
                    onKeyDown={(e) => { if (e.key === "Escape") setEditingDesc(false); }}
                    autoFocus
                    rows={2}
                    className="mt-1 w-full text-sm bg-transparent border-b border-accent outline-none text-muted resize-none"
                    placeholder="Add a description..."
                  />
                ) : (
                  <p
                    className={`mt-1 text-sm text-muted line-clamp-2 ${isCustomResolved ? "cursor-pointer hover:opacity-70 transition-opacity" : ""}`}
                    onClick={() => { if (isCustomResolved) { setDraftDesc(playlist.description ?? ""); setEditingDesc(true); } }}
                  >
                    {playlist.description || (isCustomResolved ? "Add a description..." : "")}
                  </p>
                )}
                <div className="mt-2 flex items-center gap-2 text-xs text-muted">
                  {playlist.owner && <span>{playlist.owner}</span>}
                  {trackTotal > 0 && (<><span>·</span><span>{trackTotal} song{trackTotal !== 1 && "s"}</span></>)}
                  {!isCustomResolved && playlist.followers > 0 && (<><span>·</span><span>{playlist.followers.toLocaleString()} follower{playlist.followers !== 1 && "s"}</span></>)}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  {!isCustomResolved && playlist.url && (
                    <a href={playlist.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-[#1DB954] px-5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90">Open in Spotify</a>
                  )}
                  {isCustomResolved && (
                    <button
                      onClick={() => setShowAddTrack(!showAddTrack)}
                      className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                      </svg>
                      Add Tracks
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Add track modal */}
          {showAddTrack && isCustomResolved && (
            <div className="fixed inset-0 z-50 flex items-center justify-center">
              <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => { setShowAddTrack(false); setSearchQuery(""); setSearchResults([]); }} />
              <div className="relative z-10 w-full max-w-lg mx-4 rounded-xl border border-border bg-surface shadow-2xl">
                <div className="flex items-center justify-between p-4 border-b border-border">
                  <h3 className="text-sm font-semibold">Add Tracks</h3>
                  <button onClick={() => { setShowAddTrack(false); setSearchQuery(""); setSearchResults([]); }} className="text-muted hover:text-foreground transition-colors p-1 rounded-md hover:bg-surface-hover">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
                <div className="p-4">
                  <input
                    type="text"
                    placeholder="Search for songs to add..."
                    value={searchQuery}
                    onChange={(e) => handleSearch(e.target.value)}
                    autoFocus
                    className="w-full rounded-lg border border-border bg-background py-2.5 px-3 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-accent"
                  />
                </div>
                <div className="px-4 pb-4">
                  {searching && (
                    <div className="flex justify-center py-8">
                      <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
                    </div>
                  )}
                  {searchResults.length > 0 && (
                    <div className="max-h-80 overflow-y-auto space-y-0.5">
                      {searchResults.map((t) => (
                        <div key={t.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-background transition-colors">
                          {t.image && <img src={t.image} alt="" className="h-10 w-10 rounded shrink-0" />}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{t.name}</p>
                            <p className="truncate text-xs text-muted">{t.artists}</p>
                          </div>
                          <button
                            onClick={() => handleAddTrack(t)}
                            disabled={addingTrack === t.id || tracks.some((existing) => existing.spotifyId === t.spotifyId)}
                            className="shrink-0 rounded-full border border-accent/30 p-1.5 text-accent transition-colors hover:bg-accent/10 disabled:opacity-30"
                          >
                            {tracks.some((existing) => existing.spotifyId === t.spotifyId) ? (
                              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                            ) : (
                              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {!searchQuery && !searching && searchResults.length === 0 && (
                    <p className="text-xs text-muted text-center py-8">Search Spotify to find songs to add to this playlist</p>
                  )}
                  {searchQuery && !searching && searchResults.length === 0 && (
                    <p className="text-xs text-muted text-center py-8">No results found</p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="px-4 sm:px-6">
            <div className="flex items-center gap-3 border-b border-border px-2 py-2 text-xs text-muted uppercase tracking-wider">
              <span className="w-8 text-center">#</span>
              <span className="flex-1">Title</span>
              <span className="hidden sm:block w-40 truncate">Album</span>
              <span className="w-12 text-right">
                <svg className="inline h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </span>
              {isCustomResolved && <span className="w-8" />}
            </div>

            {tracks.map((track, i) => (
              <div key={`${track.id}-${i}`} className="flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-surface-hover group">
                <span className="w-8 text-center text-xs text-muted">{i + 1}</span>
                {track.image ? (
                  <img src={track.image} alt="" className="h-10 w-10 rounded shrink-0 object-cover" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded bg-surface shrink-0">
                    <svg className="h-4 w-4 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" /></svg>
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <Link href={`/track/${slugify(`${track.artists.split(",")[0].trim()}-${track.name}`)}?track=${encodeURIComponent(track.name)}&artist=${encodeURIComponent(track.artists.split(",")[0].trim())}${track.album ? `&album=${encodeURIComponent(track.album)}` : ""}`} className="truncate text-sm font-medium group-hover:text-accent block">{track.name}</Link>
                  <Link href={`/artist/${slugify(track.artists.split(",")[0].trim())}?name=${encodeURIComponent(track.artists.split(",")[0].trim())}`} className="truncate text-xs text-muted hover:text-accent hover:underline block">{track.artists}</Link>
                </div>
                {track.album ? (
                  <Link href={`/album/${slugify(`${track.artists.split(",")[0].trim()}-${track.album}`)}?album=${encodeURIComponent(track.album)}&artist=${encodeURIComponent(track.artists.split(",")[0].trim())}`} className="hidden sm:block w-40 truncate text-xs text-muted hover:text-accent hover:underline">{track.album}</Link>
                ) : (
                  <span className="hidden sm:block w-40 truncate text-xs text-muted">{track.album}</span>
                )}
                <span className="w-12 text-right text-xs text-muted">{formatDuration(track.duration_ms)}</span>
                {isCustomResolved && (
                  <button
                    onClick={() => handleRemoveTrack(track.id)}
                    className="w-8 flex justify-center text-muted opacity-0 group-hover:opacity-100 transition-opacity hover:text-red-400"
                    title="Remove track"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                )}
              </div>
            ))}

            {!loading && tracks.length === 0 && !tracksAvailable && !isCustomResolved && (
              <div className="flex flex-col items-center justify-center py-12 text-muted">
                <p className="text-sm">Tracks unavailable for this playlist</p>
                {playlist?.url && <a href={playlist.url} target="_blank" rel="noopener noreferrer" className="mt-2 text-xs text-accent hover:underline">View on Spotify</a>}
              </div>
            )}

            {!loading && tracks.length === 0 && isCustomResolved && (
              <div className="flex flex-col items-center justify-center py-12 text-muted">
                <p className="text-sm">No tracks yet</p>
                <p className="text-xs mt-1">Use &quot;Add Tracks&quot; to search and add songs</p>
              </div>
            )}

            {loading && (
              <div className="flex justify-center py-8">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
              </div>
            )}
            <div ref={sentinel} className="h-4" />
          </div>
        </main>
      </div>
    </div>
  );
}
