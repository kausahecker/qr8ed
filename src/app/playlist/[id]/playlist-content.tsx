"use client";

import { useSession, signOut } from "next-auth/react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Sidebar from "@/components/sidebar";

type PlaylistInfo = {
  id: string;
  name: string;
  description?: string;
  image?: string;
  owner: string;
  url?: string;
  followers: number;
};

type Track = {
  id: string;
  name: string;
  artists: string;
  album: string;
  image?: string;
  duration_ms: number;
  url?: string;
  added_at: string;
};

type SearchTrack = {
  id: string;
  name: string;
  artist: string;
  album: string;
  image?: string;
  duration_ms: number;
  url?: string;
};

type SearchArtist = {
  id: string;
  name: string;
  image?: string;
  genres: string[];
  followers: number;
  url?: string;
};

type SearchAlbum = {
  id: string;
  name: string;
  image?: string;
  artist: string;
  releaseDate: string;
  totalTracks: number;
  type: string;
  url?: string;
};

type NowPlaying =
  | { playing: false }
  | { playing: true; name: string; artist: string; album: string; image?: string; progress_ms: number; duration_ms: number; url?: string; context?: { type: string; name?: string; id?: string; url?: string } };

function formatDuration(ms: number) {
  const mins = Math.floor(ms / 60000);
  const secs = Math.floor((ms % 60000) / 1000);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export default function PlaylistContent() {
  const { id } = useParams<{ id: string }>();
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
  const [nowPlaying, setNowPlaying] = useState<NowPlaying | null>(null);

  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showAddTracks, setShowAddTracks] = useState(false);
  const [addQuery, setAddQuery] = useState("");
  const [addResults, setAddResults] = useState<SearchTrack[]>([]);
  const [addArtists, setAddArtists] = useState<SearchArtist[]>([]);
  const [addAlbums, setAddAlbums] = useState<SearchAlbum[]>([]);
  const [addSearching, setAddSearching] = useState(false);
  const [addingTrack, setAddingTrack] = useState<string | null>(null);
  const addTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [trackMenuOpen, setTrackMenuOpen] = useState<string | null>(null);
  const [removingTrack, setRemovingTrack] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [modalDrilldown, setModalDrilldown] = useState<{ type: "artist" | "album"; name: string; image?: string; tracks: SearchTrack[] } | null>(null);
  const [modalDrilldownLoading, setModalDrilldownLoading] = useState(false);

  useEffect(() => {
    const poll = () =>
      fetch("/api/spotify/now-playing")
        .then((r) => r.json())
        .then(setNowPlaying)
        .catch(() => setNowPlaying({ playing: false }));
    poll();
    const interval = setInterval(poll, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!trackMenuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setTrackMenuOpen(null);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [trackMenuOpen]);

  const loadMore = useRef<() => void>(() => {});
  loadMore.current = () => {
    if (loading) return;
    if (trackTotal > 0 && trackOffset.current >= trackTotal) return;
    setLoading(true);
    const off = trackOffset.current;
    fetch(`/api/spotify/playlists/${id}?offset=${off}&limit=50`)
      .then(async (r) => {
        if (!r.ok) {
          const body = await r.json().catch(() => ({}));
          throw new Error(body.detail ? `API error ${r.status}: ${body.detail}` : `API error ${r.status}`);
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
    loadMore.current();
  }, [id]);

  useEffect(() => {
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
  }, [tracks.length, trackTotal]);

  useEffect(() => {
    clearTimeout(addTimeout.current);
    setModalDrilldown(null);
    const q = addQuery.trim();
    if (!q) {
      setAddResults([]);
      setAddArtists([]);
      setAddAlbums([]);
      return;
    }
    setAddSearching(true);
    addTimeout.current = setTimeout(() => {
      fetch(`/api/spotify/search?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((d) => {
          setAddResults(d.tracks ?? []);
          setAddArtists(d.artists ?? []);
          setAddAlbums(d.albums ?? []);
        })
        .catch(() => {
          setAddResults([]);
          setAddArtists([]);
          setAddAlbums([]);
        })
        .finally(() => setAddSearching(false));
    }, 300);
    return () => clearTimeout(addTimeout.current);
  }, [addQuery]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { alert("Please select an image file"); return; }
    setUploadingImage(true);
    try {
      const img = new Image();
      const url = URL.createObjectURL(file);
      await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = reject; img.src = url; });
      const canvas = document.createElement("canvas");
      const size = Math.min(img.width, img.height, 1000);
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext("2d")!;
      const sx = (img.width - size) / 2; const sy = (img.height - size) / 2;
      ctx.drawImage(img, sx, sy, size, size, 0, 0, size, size);
      URL.revokeObjectURL(url);
      let quality = 0.9; let base64 = "";
      while (quality > 0.1) {
        base64 = canvas.toDataURL("image/jpeg", quality);
        if (Math.ceil((base64.split(",")[1].length) * 3 / 4) <= 256 * 1024) break;
        quality -= 0.1;
      }
      const res = await fetch(`/api/spotify/playlists/${id}/image`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64 }),
      });
      if (res.ok) { setPlaylist((prev) => prev ? { ...prev, image: base64 } : prev); }
      else { const err = await res.json().catch(() => ({ error: "Upload failed" })); alert(err.error || "Failed to upload image"); }
    } catch { alert("Failed to process image"); }
    setUploadingImage(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAddTrack = async (track: SearchTrack) => {
    setAddingTrack(track.id);
    try {
      const res = await fetch(`/api/spotify/playlists/${id}/tracks`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uris: [`spotify:track:${track.id}`] }),
      });
      if (res.ok) {
        const newTrack: Track = { id: track.id, name: track.name, artists: track.artist, album: track.album, image: track.image, duration_ms: track.duration_ms, url: track.url, added_at: new Date().toISOString() };
        setTracks((prev) => [...prev, newTrack]);
        setTrackTotal((prev) => prev + 1);
        setAddResults((prev) => prev.filter((t) => t.id !== track.id));
      } else { const err = await res.json().catch(() => ({ error: "Failed to add track" })); alert(err.error || "Failed to add track"); }
    } catch { alert("Failed to add track"); }
    setAddingTrack(null);
  };

  const handleRemoveTrack = async (track: Track, index: number) => {
    setTrackMenuOpen(null);
    setRemovingTrack(track.id);
    try {
      const res = await fetch(`/api/spotify/playlists/${id}/tracks`, {
        method: "DELETE", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uris: [`spotify:track:${track.id}`] }),
      });
      if (res.ok) {
        setTracks((prev) => prev.filter((_, i) => i !== index));
        setTrackTotal((prev) => Math.max(0, prev - 1));
      } else { const err = await res.json().catch(() => ({ error: "Failed to remove track" })); alert(err.error || "Failed to remove track"); }
    } catch { alert("Failed to remove track"); }
    setRemovingTrack(null);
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
          <Link href="/" className="rounded-lg px-4 py-2 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground">Go back</Link>
          <button onClick={() => { setError(null); loadMore.current(); }} className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90">Retry</button>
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
          <Link href="/" className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface-hover hover:text-foreground">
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
        <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} nowPlaying={nowPlaying} />

        <main className="flex-1 overflow-y-auto">
          {playlist && (
            <div className="flex items-end gap-5 p-4 sm:p-6 pb-4">
              <div className="relative group shrink-0">
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                {playlist.image ? (
                  <img src={playlist.image} alt="" className="h-32 w-32 rounded-lg shadow-lg sm:h-48 sm:w-48 object-cover" />
                ) : (
                  <div className="flex h-32 w-32 items-center justify-center rounded-lg bg-surface shadow-lg sm:h-48 sm:w-48">
                    <svg className="h-12 w-12 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" /></svg>
                  </div>
                )}
                <button onClick={() => fileInputRef.current?.click()} disabled={uploadingImage} className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/0 opacity-0 transition-all group-hover:bg-black/50 group-hover:opacity-100">
                  {uploadingImage ? (
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-white">
                      <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" /><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" /></svg>
                      <span className="text-xs font-medium">Change image</span>
                    </div>
                  )}
                </button>
              </div>

              <div className="min-w-0 flex-1 pb-1">
                <p className="text-xs text-muted uppercase tracking-wider mb-1">Playlist</p>
                <h2 className="text-2xl font-bold sm:text-4xl truncate">{playlist.name}</h2>
                {playlist.description && <p className="mt-1 text-sm text-muted line-clamp-2">{playlist.description}</p>}
                <div className="mt-2 flex items-center gap-2 text-xs text-muted">
                  <span>{playlist.owner}</span>
                  {trackTotal > 0 && (<><span>·</span><span>{trackTotal} song{trackTotal !== 1 && "s"}</span></>)}
                  {playlist.followers > 0 && (<><span>·</span><span>{playlist.followers.toLocaleString()} follower{playlist.followers !== 1 && "s"}</span></>)}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  {playlist.url && (
                    <a href={playlist.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-[#1DB954] px-5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90">Open in Spotify</a>
                  )}
                  <button onClick={() => setShowAddTracks(true)} className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-semibold text-muted transition-colors hover:bg-surface-hover hover:text-foreground">
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
                    Add tracks
                  </button>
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
              <span className="w-8" />
            </div>

            {tracks.map((track, i) => (
              <div key={`${track.id}-${i}`} className={`flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-surface-hover group ${removingTrack === track.id ? "opacity-50" : ""}`}>
                <span className="w-8 text-center text-xs text-muted">{i + 1}</span>
                <a href={track.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 flex-1 min-w-0">
                  {track.image && <img src={track.image} alt="" className="h-10 w-10 rounded shrink-0" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium group-hover:text-accent">{track.name}</p>
                    <p className="truncate text-xs text-muted">{track.artists}</p>
                  </div>
                </a>
                <span className="hidden sm:block w-40 truncate text-xs text-muted">{track.album}</span>
                <span className="w-12 text-right text-xs text-muted">{formatDuration(track.duration_ms)}</span>
                <div className="relative w-8 flex justify-center">
                  <button onClick={() => setTrackMenuOpen(trackMenuOpen === `${track.id}-${i}` ? null : `${track.id}-${i}`)} className="rounded-md p-1 text-muted opacity-0 transition-opacity group-hover:opacity-100 hover:bg-surface hover:text-foreground">
                    <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" /></svg>
                  </button>
                  {trackMenuOpen === `${track.id}-${i}` && (
                    <div ref={menuRef} className="absolute right-0 top-8 z-20 min-w-[180px] rounded-lg border border-border bg-background py-1 shadow-xl">
                      <a href={track.url} target="_blank" rel="noopener noreferrer" onClick={() => setTrackMenuOpen(null)} className="flex items-center gap-2 px-3 py-2 text-sm text-muted transition-colors hover:bg-surface-hover hover:text-foreground">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" /></svg>
                        Open in Spotify
                      </a>
                      <button onClick={() => handleRemoveTrack(track, i)} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-400 transition-colors hover:bg-surface-hover">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>
                        Remove from playlist
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {!loading && tracks.length === 0 && !tracksAvailable && (
              <div className="flex flex-col items-center justify-center py-12 text-muted">
                <p className="text-sm">Tracks unavailable for this playlist</p>
                {playlist?.url && <a href={playlist.url} target="_blank" rel="noopener noreferrer" className="mt-2 text-xs text-accent hover:underline">View on Spotify</a>}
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

      {/* Add tracks modal */}
      {showAddTracks && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => { setShowAddTracks(false); setAddQuery(""); setAddResults([]); setAddArtists([]); setAddAlbums([]); setModalDrilldown(null); }}>
          <div className="mx-4 w-full max-w-2xl rounded-xl border border-border bg-background shadow-xl flex flex-col max-h-[85vh]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 pb-0">
              <h3 className="text-lg font-semibold">Add to playlist</h3>
              <button onClick={() => { setShowAddTracks(false); setAddQuery(""); setAddResults([]); setAddArtists([]); setAddAlbums([]); setModalDrilldown(null); }} className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface-hover hover:text-foreground">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="p-4">
              <div className="relative">
                <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" /></svg>
                <input type="text" placeholder="Search artists, albums, songs..." value={addQuery} onChange={(e) => setAddQuery(e.target.value)} autoFocus className="w-full rounded-lg border border-border bg-surface py-2.5 pl-9 pr-9 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-accent" />
                {addQuery && (
                  <button onClick={() => setAddQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground">
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-4">
              {addSearching && (
                <div className="flex justify-center py-6">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
                </div>
              )}

              {!addSearching && addQuery.trim() && addResults.length === 0 && addArtists.length === 0 && addAlbums.length === 0 && (
                <p className="py-6 text-center text-sm text-muted">No results</p>
              )}

              {!addSearching && (addResults.length > 0 || addArtists.length > 0 || addAlbums.length > 0) && (
                <div className="flex flex-col gap-6">
                  {modalDrilldown ? (
                    <div>
                      <button onClick={() => setModalDrilldown(null)} className="mb-3 flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-foreground">
                        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" /></svg>
                        Back to results
                      </button>
                      <div className="mb-3 flex items-center gap-3">
                        {modalDrilldown.image ? (
                          <img src={modalDrilldown.image} alt="" className={`h-14 w-14 shadow object-cover ${modalDrilldown.type === "artist" ? "rounded-full" : "rounded-lg"}`} />
                        ) : (
                          <div className={`flex h-14 w-14 items-center justify-center bg-surface text-muted shadow ${modalDrilldown.type === "artist" ? "rounded-full" : "rounded-lg"}`}>
                            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" /></svg>
                          </div>
                        )}
                        <div>
                          <p className="text-[10px] text-muted uppercase tracking-wider">{modalDrilldown.type === "artist" ? "Top Tracks" : "Album"}</p>
                          <h4 className="text-sm font-bold">{modalDrilldown.name}</h4>
                        </div>
                      </div>
                      {modalDrilldownLoading ? (
                        <div className="flex justify-center py-6">
                          <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
                        </div>
                      ) : modalDrilldown.tracks.length === 0 ? (
                        <p className="py-4 text-center text-sm text-muted">No tracks found</p>
                      ) : (
                        <div className="flex flex-col gap-0.5">
                          {modalDrilldown.tracks.map((t) => {
                            const alreadyAdded = tracks.some((existing) => existing.id === t.id);
                            return (
                              <div key={t.id} className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface-hover">
                                {t.image ? (
                                  <img src={t.image} alt="" className="h-10 w-10 rounded shrink-0" />
                                ) : (
                                  <div className="flex h-10 w-10 items-center justify-center rounded bg-surface text-muted shrink-0">
                                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" /></svg>
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium">{t.name}</p>
                                  <p className="truncate text-xs text-muted">{t.artist} &middot; {t.album}</p>
                                </div>
                                <span className="shrink-0 text-xs text-muted mr-2">{formatDuration(t.duration_ms)}</span>
                                {alreadyAdded ? (
                                  <span className="shrink-0 rounded-full bg-accent/10 px-3 py-1 text-xs font-medium text-accent">Added</span>
                                ) : (
                                  <button onClick={() => handleAddTrack(t)} disabled={addingTrack === t.id} className="shrink-0 rounded-full border border-border px-3 py-1 text-xs font-medium text-muted transition-colors hover:bg-accent hover:text-white hover:border-accent disabled:opacity-50">
                                    {addingTrack === t.id ? <div className="h-3 w-3 animate-spin rounded-full border border-muted border-t-foreground" /> : "Add"}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : (
                  <>
                  {/* Artists */}
                  {addArtists.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-muted uppercase tracking-wider mb-2">Artists</h4>
                      <div className="flex gap-3 overflow-x-auto pb-1">
                        {addArtists.slice(0, 6).map((a) => (
                          <button
                            key={a.id}
                            onClick={() => {
                              setModalDrilldown({ type: "artist", name: a.name, image: a.image, tracks: [] });
                              setModalDrilldownLoading(true);
                              fetch(`/api/spotify/artists/${a.id}/top-tracks`)
                                .then((r) => r.json())
                                .then((d) => {
                                  console.log("Artist top-tracks response:", d);
                                  setModalDrilldown({ type: "artist", name: a.name, image: a.image, tracks: d.tracks ?? [] });
                                })
                                .catch((err) => {
                                  console.error("Artist top-tracks fetch error:", err);
                                  setModalDrilldown({ type: "artist", name: a.name, image: a.image, tracks: [] });
                                })
                                .finally(() => setModalDrilldownLoading(false));
                            }}
                            className="group flex flex-col items-center gap-1.5 shrink-0 w-20"
                          >
                            {a.image ? (
                              <img src={a.image} alt="" className="h-16 w-16 rounded-full object-cover shadow" />
                            ) : (
                              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface text-muted shadow">
                                <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" /></svg>
                              </div>
                            )}
                            <p className="truncate text-xs font-medium text-center w-full group-hover:text-accent">{a.name}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Albums */}
                  {addAlbums.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-muted uppercase tracking-wider mb-2">Albums</h4>
                      <div className="flex gap-3 overflow-x-auto pb-1">
                        {addAlbums.slice(0, 6).map((a) => (
                          <button
                            key={a.id}
                            onClick={() => {
                              setModalDrilldown({ type: "album", name: a.name, image: a.image, tracks: [] });
                              setModalDrilldownLoading(true);
                              fetch(`/api/spotify/albums/${a.id}/tracks`)
                                .then((r) => r.json())
                                .then((d) => setModalDrilldown({ type: "album", name: a.name, image: a.image ?? d.album?.image, tracks: d.tracks ?? [] }))
                                .catch(() => setModalDrilldown({ type: "album", name: a.name, image: a.image, tracks: [] }))
                                .finally(() => setModalDrilldownLoading(false));
                            }}
                            className="group shrink-0 w-28 text-left"
                          >
                            <div className="aspect-square overflow-hidden rounded-lg bg-surface shadow">
                              {a.image ? (
                                <img src={a.image} alt="" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105" />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-muted">
                                  <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" /></svg>
                                </div>
                              )}
                            </div>
                            <p className="mt-1 truncate text-xs font-medium group-hover:text-accent">{a.name}</p>
                            <p className="truncate text-[10px] text-muted">{a.artist}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Songs */}
                  {addResults.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-muted uppercase tracking-wider mb-2">Songs</h4>
                      <div className="flex flex-col gap-0.5">
                        {addResults.map((t) => {
                          const alreadyAdded = tracks.some((existing) => existing.id === t.id);
                          return (
                            <div key={t.id} className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface-hover">
                              {t.image ? (
                                <img src={t.image} alt="" className="h-10 w-10 rounded shrink-0" />
                              ) : (
                                <div className="flex h-10 w-10 items-center justify-center rounded bg-surface text-muted shrink-0">
                                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" /></svg>
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium">{t.name}</p>
                                <p className="truncate text-xs text-muted">{t.artist} &middot; {t.album}</p>
                              </div>
                              <span className="shrink-0 text-xs text-muted mr-2">{formatDuration(t.duration_ms)}</span>
                              {alreadyAdded ? (
                                <span className="shrink-0 rounded-full bg-accent/10 px-3 py-1 text-xs font-medium text-accent">Added</span>
                              ) : (
                                <button onClick={() => handleAddTrack(t)} disabled={addingTrack === t.id} className="shrink-0 rounded-full border border-border px-3 py-1 text-xs font-medium text-muted transition-colors hover:bg-accent hover:text-white hover:border-accent disabled:opacity-50">
                                  {addingTrack === t.id ? <div className="h-3 w-3 animate-spin rounded-full border border-muted border-t-foreground" /> : "Add"}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  </>
                  )}
                </div>
              )}

              {!addQuery.trim() && (
                <p className="py-6 text-center text-sm text-muted">Search for artists, albums, or songs to add</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
