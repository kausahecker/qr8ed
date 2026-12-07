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
        <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />

        <main className="flex-1 overflow-y-auto">
          {playlist && (
            <div className="flex items-end gap-5 p-4 sm:p-6 pb-4">
              <div className="shrink-0">
                {playlist.image ? (
                  <img src={playlist.image} alt="" className="h-32 w-32 rounded-lg shadow-lg sm:h-48 sm:w-48 object-cover" />
                ) : (
                  <div className="flex h-32 w-32 items-center justify-center rounded-lg bg-surface shadow-lg sm:h-48 sm:w-48">
                    <svg className="h-12 w-12 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1"><path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" /></svg>
                  </div>
                )}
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
                {playlist.url && (
                  <div className="mt-3">
                    <a href={playlist.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-[#1DB954] px-5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90">Open in Spotify</a>
                  </div>
                )}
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
            </div>

            {tracks.map((track, i) => (
              <a key={`${track.id}-${i}`} href={track.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-surface-hover group">
                <span className="w-8 text-center text-xs text-muted">{i + 1}</span>
                {track.image && <img src={track.image} alt="" className="h-10 w-10 rounded shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium group-hover:text-accent">{track.name}</p>
                  <p className="truncate text-xs text-muted">{track.artists}</p>
                </div>
                <span className="hidden sm:block w-40 truncate text-xs text-muted">{track.album}</span>
                <span className="w-12 text-right text-xs text-muted">{formatDuration(track.duration_ms)}</span>
              </a>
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
    </div>
  );
}
