"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app-shell";

type ArtistData = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  bio: string | null;
  genres: string[];
  spotifyUrl: string | null;
  itunesUrl: string | null;
  deezerUrl: string | null;
  geniusUrl: string | null;
  albums: { id: string; name: string; slug: string; image: string | null; releaseDate: string | null; albumType: string; totalTracks: number }[];
  tracks: { id: string; name: string; slug: string; image: string | null; durationMs: number; previewUrl: string | null }[];
};

export default function ArtistPage() {
  return <Suspense><ArtistContent /></Suspense>;
}

function ArtistContent() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const [artist, setArtist] = useState<ArtistData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [playingTrack, setPlayingTrack] = useState<string | null>(null);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);

  useEffect(() => {
    const artistName = searchParams.get("name");

    fetch(`/api/music/artist/${slug}`)
      .then(async (r) => {
        if (r.ok) return r.json();
        if (r.status === 404 && artistName) {
          const resolveRes = await fetch(`/api/music/resolve?${new URLSearchParams({ artist: artistName, type: "artist" })}`);
          if (resolveRes.ok) {
            const retryRes = await fetch(`/api/music/artist/${slug}`);
            if (retryRes.ok) return retryRes.json();
          }
        }
        setNotFound(true); setLoading(false); return null;
      })
      .then((d) => {
        if (d) setArtist(d.artist);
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

  if (notFound || !artist) return (
    <AppShell>
      <div className="flex flex-col items-center justify-center py-20 text-muted">
        <p className="text-lg font-medium">Artist not found</p>
        <Link href="/discover" className="mt-2 text-sm text-accent hover:underline">Search for music</Link>
      </div>
    </AppShell>
  );

  const externalLinks = [
    artist.spotifyUrl && { name: "Spotify", url: artist.spotifyUrl, color: "#1DB954" },
    artist.itunesUrl && { name: "Apple Music", url: artist.itunesUrl, color: "#FC3C44" },
    artist.deezerUrl && { name: "Deezer", url: artist.deezerUrl, color: "#A238FF" },
    artist.geniusUrl && { name: "Genius", url: artist.geniusUrl, color: "#FFFF64" },
  ].filter(Boolean) as { name: string; url: string; color: string }[];

  return (
    <AppShell>
      <div className="flex flex-col items-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-3xl">
          {/* Header */}
          <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-end mb-10">
            {artist.image ? (
              <img src={artist.image} alt="" className="h-40 w-40 rounded-full object-cover shadow-lg" />
            ) : (
              <div className="flex h-40 w-40 items-center justify-center rounded-full bg-surface shadow-lg">
                <svg className="h-16 w-16 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                </svg>
              </div>
            )}
            <div className="text-center sm:text-left">
              <p className="text-xs font-medium text-muted uppercase tracking-wider mb-1">Artist</p>
              <h1 className="text-3xl sm:text-4xl font-bold">{artist.name}</h1>
              {artist.genres.length > 0 && (
                <p className="text-sm text-muted mt-1">{artist.genres.join(", ")}</p>
              )}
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

          {/* Top Tracks */}
          {artist.tracks.length > 0 && (
            <div className="mb-10">
              <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">Tracks</h2>
              <div className="rounded-xl border border-border bg-surface divide-y divide-border">
                {artist.tracks.map((t) => (
                  <div key={t.id} className="flex items-center gap-3 px-4 py-3">
                    {t.previewUrl ? (
                      <button onClick={() => playPreview(t.id, t.previewUrl!)} className="shrink-0">
                        <div className="flex h-9 w-9 items-center justify-center rounded bg-accent/10">
                          {playingTrack === t.id ? (
                            <svg className="h-4 w-4 text-accent" fill="currentColor" viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>
                          ) : (
                            <svg className="h-4 w-4 text-accent" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                          )}
                        </div>
                      </button>
                    ) : t.image ? (
                      <img src={t.image} alt="" className="h-9 w-9 rounded object-cover shrink-0" />
                    ) : (
                      <div className="flex h-9 w-9 items-center justify-center rounded bg-accent/10 shrink-0">
                        <svg className="h-4 w-4 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
                        </svg>
                      </div>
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
            </div>
          )}

          {/* Albums */}
          {artist.albums.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">Albums</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                {artist.albums.map((a) => (
                  <Link key={a.id} href={`/album/${a.slug}`} className="group">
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
                    <p className="truncate text-xs text-muted">
                      {a.releaseDate?.slice(0, 4)} {a.albumType !== "album" && `· ${a.albumType}`}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
