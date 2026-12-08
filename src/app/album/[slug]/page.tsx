"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app-shell";

type AlbumData = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  releaseDate: string | null;
  totalTracks: number;
  albumType: string;
  spotifyUrl: string | null;
  itunesUrl: string | null;
  deezerUrl: string | null;
  artist: { id: string; name: string; slug: string; image: string | null };
  tracks: { id: string; name: string; slug: string; image: string | null; durationMs: number; previewUrl: string | null }[];
};

export default function AlbumPage() {
  return <Suspense><AlbumContent /></Suspense>;
}

function AlbumContent() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const [album, setAlbum] = useState<AlbumData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [playingTrack, setPlayingTrack] = useState<string | null>(null);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);

  useEffect(() => {
    const albumName = searchParams.get("album");
    const artistName = searchParams.get("artist");

    fetch(`/api/music/album/${slug}`)
      .then(async (r) => {
        if (r.ok) return r.json();
        if (r.status === 404 && albumName && artistName) {
          const resolveRes = await fetch(`/api/music/resolve?${new URLSearchParams({ album: albumName, artist: artistName, type: "album" })}`);
          if (resolveRes.ok) {
            const retryRes = await fetch(`/api/music/album/${slug}`);
            if (retryRes.ok) return retryRes.json();
          }
        }
        setNotFound(true); setLoading(false); return null;
      })
      .then((d) => {
        if (d) setAlbum(d.album);
        setLoading(false);
      })
      .catch(() => { setNotFound(true); setLoading(false); });
  }, [slug, searchParams]);

  useEffect(() => {
    return () => { audio?.pause(); };
  }, [audio]);

  const playPreview = (trackId: string, url: string) => {
    audio?.pause();
    if (playingTrack === trackId) {
      setPlayingTrack(null);
      return;
    }
    const a = new Audio(url);
    a.addEventListener("ended", () => setPlayingTrack(null));
    a.play();
    setAudio(a);
    setPlayingTrack(trackId);
  };

  if (loading) return (
    <AppShell>
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
      </div>
    </AppShell>
  );

  if (notFound || !album) return (
    <AppShell>
      <div className="flex flex-col items-center justify-center py-20 text-muted">
        <p className="text-lg font-medium">Album not found</p>
        <Link href="/discover" className="mt-2 text-sm text-accent hover:underline">Search for music</Link>
      </div>
    </AppShell>
  );

  const externalLinks = [
    album.spotifyUrl && { name: "Spotify", url: album.spotifyUrl, color: "#1DB954" },
    album.itunesUrl && { name: "Apple Music", url: album.itunesUrl, color: "#FC3C44" },
    album.deezerUrl && { name: "Deezer", url: album.deezerUrl, color: "#A238FF" },
  ].filter(Boolean) as { name: string; url: string; color: string }[];

  return (
    <AppShell>
      <div className="flex flex-col items-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-2xl">
          {/* Header */}
          <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-end mb-8">
            {album.image ? (
              <img src={album.image} alt="" className="h-48 w-48 sm:h-56 sm:w-56 rounded-xl object-cover shadow-lg" />
            ) : (
              <div className="flex h-48 w-48 sm:h-56 sm:w-56 items-center justify-center rounded-xl bg-surface shadow-lg">
                <svg className="h-16 w-16 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
                </svg>
              </div>
            )}
            <div className="text-center sm:text-left">
              <p className="text-xs font-medium text-muted uppercase tracking-wider mb-1">
                {album.albumType === "single" ? "Single" : album.albumType === "compilation" ? "Compilation" : "Album"}
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold mb-1">{album.name}</h1>
              <p className="text-lg text-muted">
                <Link href={`/artist/${album.artist.slug}`} className="hover:text-accent transition-colors">
                  {album.artist.name}
                </Link>
              </p>
              <p className="text-xs text-muted mt-1">
                {album.releaseDate && <>{album.releaseDate.slice(0, 4)} · </>}
                {album.tracks.length || album.totalTracks} track{(album.tracks.length || album.totalTracks) !== 1 && "s"}
              </p>
              {externalLinks.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3 justify-center sm:justify-start">
                  {externalLinks.map((link) => (
                    <a key={link.name} href={link.url} target="_blank" rel="noopener noreferrer"
                      className="rounded-full border border-border px-4 py-1.5 text-sm font-medium transition-colors hover:bg-surface-hover"
                      style={{ borderColor: link.color + "40" }}>
                      {link.name}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Tracklist */}
          {album.tracks.length > 0 && (
            <div className="rounded-xl border border-border bg-surface divide-y divide-border">
              {album.tracks.map((t, i) => (
                <div key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="w-6 text-xs text-muted text-right shrink-0">{i + 1}</span>
                  {t.previewUrl ? (
                    <button onClick={() => playPreview(t.id, t.previewUrl!)} className="shrink-0">
                      <div className="flex h-8 w-8 items-center justify-center rounded bg-accent/10">
                        {playingTrack === t.id ? (
                          <svg className="h-3.5 w-3.5 text-accent" fill="currentColor" viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>
                        ) : (
                          <svg className="h-3.5 w-3.5 text-accent" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                        )}
                      </div>
                    </button>
                  ) : (
                    <div className="w-8 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <Link href={`/track/${t.slug}`} className="text-sm font-medium hover:text-accent transition-colors truncate block">{t.name}</Link>
                  </div>
                  {t.durationMs > 0 && (
                    <span className="text-xs text-muted shrink-0">
                      {Math.floor(t.durationMs / 60000)}:{String(Math.floor((t.durationMs % 60000) / 1000)).padStart(2, "0")}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
