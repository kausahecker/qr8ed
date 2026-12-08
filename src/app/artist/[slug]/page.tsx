"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app-shell";
import { User, Music, Play, Pause, Disc } from "lucide-react";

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
        <Disc className="h-16 w-16 mb-4 opacity-30" />
        <p className="text-lg font-medium text-foreground">Artist not found</p>
        <Link href="/discover" className="mt-3 text-sm text-accent hover:underline">Search for music</Link>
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

          {/* Artist Header — Vinyl Disc */}
          <div className="flex flex-col sm:flex-row gap-8 items-center sm:items-end mb-12">
            <div className="relative shrink-0">
              {/* Outer vinyl ring */}
              <div className="relative h-44 w-44 sm:h-52 sm:w-52 rounded-full"
                style={{
                  background: "radial-gradient(circle, transparent 38%, #18181b 39%, #18181b 42%, #0a0a0a 43%, #0a0a0a 55%, #18181b 56%, #18181b 58%, #111113 59%, #111113 70%, #18181b 71%, #18181b 72%, #1a1a1d 73%)",
                  boxShadow: "0 0 60px rgba(139, 92, 246, 0.08), inset 0 0 30px rgba(0,0,0,0.5)"
                }}
              >
                {/* Center label (artist image) */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="h-[42%] w-[42%] rounded-full overflow-hidden ring-2 ring-border shadow-xl">
                    {artist.image ? (
                      <img src={artist.image} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-surface">
                        <User className="h-10 w-10 text-muted" />
                      </div>
                    )}
                  </div>
                </div>
                {/* Spindle hole */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-background ring-1 ring-border z-10" />
              </div>
              {/* Subtle vinyl shine */}
              <div className="absolute inset-0 rounded-full pointer-events-none"
                style={{ background: "linear-gradient(135deg, rgba(255,255,255,0.03) 0%, transparent 50%, rgba(255,255,255,0.01) 100%)" }}
              />
            </div>

            <div className="text-center sm:text-left flex-1">
              <p className="text-[11px] font-semibold text-muted uppercase tracking-[0.2em] mb-1">Artist</p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">{artist.name}</h1>
              {artist.genres.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-3 justify-center sm:justify-start">
                  {artist.genres.map((g) => (
                    <span key={g} className="rounded-full px-3 py-0.5 text-[11px] font-medium bg-amber-500/8 text-amber-300/80 ring-1 ring-amber-500/15">
                      {g}
                    </span>
                  ))}
                </div>
              )}
              {externalLinks.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4 justify-center sm:justify-start">
                  {externalLinks.map((link) => (
                    <a key={link.name} href={link.url} target="_blank" rel="noopener noreferrer"
                      className="rounded-full px-4 py-1.5 text-xs font-medium ring-1 transition-colors hover:bg-white/[0.04]"
                      style={{ color: link.color, borderColor: link.color + "30" }}>
                      {link.name}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Tracks — Record Sleeve Style */}
          {artist.tracks.length > 0 && (
            <div className="mb-12">
              <div className="flex items-center gap-4 mb-5">
                <div className="h-px flex-1 bg-border" />
                <h2 className="text-[11px] font-bold text-muted uppercase tracking-[0.3em] flex items-center gap-2">
                  <Disc className="h-3.5 w-3.5" />
                  Tracks
                </h2>
                <div className="h-px flex-1 bg-border" />
              </div>
              <div className="rounded-2xl ring-1 ring-border bg-surface overflow-hidden">
                {artist.tracks.map((t, i) => (
                  <div key={t.id} className={`flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-surface-hover group ${i > 0 ? "border-t border-border/50" : ""}`}>
                    {t.previewUrl ? (
                      <button onClick={() => playPreview(t.id, t.previewUrl!)} className="shrink-0 group/play">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full ring-1 ring-border transition-all group-hover/play:ring-accent group-hover/play:bg-accent/10">
                          {playingTrack === t.id ? (
                            <Pause className="h-3.5 w-3.5 text-accent" fill="currentColor" />
                          ) : (
                            <Play className="h-3.5 w-3.5 text-muted group-hover/play:text-accent ml-0.5" fill="currentColor" />
                          )}
                        </div>
                      </button>
                    ) : t.image ? (
                      <img src={t.image} alt="" className="h-9 w-9 rounded-full object-cover ring-1 ring-border shrink-0" />
                    ) : (
                      <div className="flex h-9 w-9 items-center justify-center rounded-full ring-1 ring-border bg-surface-hover shrink-0">
                        <Music className="h-4 w-4 text-muted" />
                      </div>
                    )}
                    <span className="w-6 text-right text-xs text-muted/60 font-mono shrink-0">{String(i + 1).padStart(2, "0")}</span>
                    <div className="min-w-0 flex-1">
                      <Link href={`/track/${t.slug}`} className="text-sm font-medium hover:text-accent transition-colors truncate block">{t.name}</Link>
                    </div>
                    {t.durationMs > 0 && (
                      <span className="text-xs text-muted font-mono shrink-0">
                        {Math.floor(t.durationMs / 60000)}:{String(Math.floor((t.durationMs % 60000) / 1000)).padStart(2, "0")}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Albums — Vinyl Collection */}
          {artist.albums.length > 0 && (
            <div>
              <div className="flex items-center gap-4 mb-5">
                <div className="h-px flex-1 bg-border" />
                <h2 className="text-[11px] font-bold text-muted uppercase tracking-[0.3em] flex items-center gap-2">
                  <Disc className="h-3.5 w-3.5" />
                  Albums
                </h2>
                <div className="h-px flex-1 bg-border" />
              </div>
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4">
                {artist.albums.map((a) => (
                  <Link key={a.id} href={`/album/${a.slug}`} className="group text-center">
                    {/* Album as vinyl in a sleeve */}
                    <div className="relative mx-auto w-full aspect-square max-w-[160px]">
                      {/* The vinyl disc behind */}
                      <div className="absolute top-1 right-0 h-full w-full rounded-full bg-gradient-to-br from-[#1a1a1d] via-[#111113] to-[#0a0a0a] ring-1 ring-white/5 transition-transform duration-300 group-hover:translate-x-3 group-hover:-translate-y-1"
                        style={{ boxShadow: "inset 0 0 20px rgba(0,0,0,0.5)" }}
                      >
                        <div className="absolute inset-0 rounded-full"
                          style={{ background: "radial-gradient(circle, transparent 20%, rgba(255,255,255,0.02) 21%, transparent 22%, transparent 40%, rgba(255,255,255,0.015) 41%, transparent 42%, transparent 60%, rgba(255,255,255,0.01) 61%, transparent 62%)" }}
                        />
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-muted/30" />
                      </div>
                      {/* The album sleeve */}
                      <div className="relative h-full w-full overflow-hidden rounded-lg ring-1 ring-border shadow-lg bg-surface">
                        {a.image ? (
                          <img src={a.image} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted">
                            <Disc className="h-10 w-10 opacity-40" />
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="mt-3 truncate text-sm font-semibold group-hover:text-accent transition-colors">{a.name}</p>
                    <p className="truncate text-xs text-muted">
                      {a.releaseDate?.slice(0, 4)}{a.albumType !== "album" && ` · ${a.albumType}`}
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
