"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app-shell";
import { useImageColors } from "@/lib/use-image-color";
import { Music, Play, Pause, ExternalLink } from "lucide-react";

type TrackData = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  durationMs: number;
  previewUrl: string | null;
  spotifyUrl: string | null;
  itunesUrl: string | null;
  deezerUrl: string | null;
  geniusId: string | null;
  geniusUrl: string | null;
  artist: { id: string; name: string; slug: string; image: string | null };
  album: { id: string; name: string; slug: string; image: string | null } | null;
};

type GeniusData = {
  song: {
    title: string;
    url: string;
    writersAndProducers: { writers: string[]; producers: string[] };
    relationships: { type: string; songs: { title: string; artist: string; url: string }[] }[];
    releaseDate: string | null;
    description: string | null;
  };
  annotations: { body: string; referentText: string; votes: number }[];
} | null;

export default function TrackPage() {
  return <Suspense><TrackContent /></Suspense>;
}

function TrackContent() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const [track, setTrack] = useState<TrackData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const [genius, setGenius] = useState<GeniusData>(null);
  const [geniusLoading, setGeniusLoading] = useState(false);
  const [lyrics, setLyrics] = useState<string | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsExpanded, setLyricsExpanded] = useState(false);
  const artColors = useImageColors(track?.image ?? track?.album?.image);

  useEffect(() => {
    const trackName = searchParams.get("track");
    const artistName = searchParams.get("artist");
    const albumName = searchParams.get("album");

    fetch(`/api/music/track/${slug}`)
      .then(async (r) => {
        if (r.ok) return r.json();
        if (r.status === 404 && trackName && artistName) {
          const resolveParams = new URLSearchParams({ track: trackName, artist: artistName, type: "track" });
          if (albumName) resolveParams.set("album", albumName);
          const resolveRes = await fetch(`/api/music/resolve?${resolveParams}`);
          if (resolveRes.ok) {
            const retryRes = await fetch(`/api/music/track/${slug}`);
            if (retryRes.ok) return retryRes.json();
          }
        }
        setNotFound(true); setLoading(false); return null;
      })
      .then((d) => {
        if (d) setTrack(d.track);
        setLoading(false);
      })
      .catch(() => { setNotFound(true); setLoading(false); });
  }, [slug, searchParams]);

  useEffect(() => {
    if (!track?.geniusId) return;
    setGeniusLoading(true);
    fetch(`/api/music/genius/${track.geniusId}`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d) setGenius(d); })
      .catch(() => {})
      .finally(() => setGeniusLoading(false));
  }, [track?.geniusId]);

  useEffect(() => {
    if (!track?.geniusUrl) return;
    setLyricsLoading(true);
    fetch(`/api/music/lyrics/${slug}`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d?.lyrics) setLyrics(d.lyrics); })
      .catch(() => {})
      .finally(() => setLyricsLoading(false));
  }, [track?.geniusUrl, slug]);

  useEffect(() => {
    return () => { audio?.pause(); };
  }, [audio]);

  const togglePreview = () => {
    if (!track?.previewUrl) return;
    if (audio) {
      if (playing) { audio.pause(); setPlaying(false); }
      else { audio.play(); setPlaying(true); }
    } else {
      const a = new Audio(track.previewUrl);
      a.addEventListener("ended", () => setPlaying(false));
      a.play();
      setAudio(a);
      setPlaying(true);
    }
  };

  if (loading) return (
    <AppShell>
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
      </div>
    </AppShell>
  );

  if (notFound || !track) return (
    <AppShell>
      <div className="flex flex-col items-center justify-center py-20 text-muted">
        <div className="mb-4 h-24 w-24 rounded-full bg-surface flex items-center justify-center ring-1 ring-border">
          <Music className="h-10 w-10" />
        </div>
        <p className="text-lg font-medium text-foreground">Track not found</p>
        <p className="mt-1 text-sm">This record isn&apos;t in our collection</p>
        <Link href="/discover" className="mt-4 text-sm text-accent hover:underline">Search the catalogue</Link>
      </div>
    </AppShell>
  );

  const displayImage = track.image ?? track.album?.image;
  const externalLinks = [
    track.spotifyUrl && { name: "Spotify", url: track.spotifyUrl, color: "#1DB954", bg: "#1DB95420" },
    track.itunesUrl && { name: "Apple Music", url: track.itunesUrl, color: "#FC3C44", bg: "#FC3C4420" },
    track.deezerUrl && { name: "Deezer", url: track.deezerUrl, color: "#A238FF", bg: "#A238FF20" },
    track.geniusUrl && { name: "Genius", url: track.geniusUrl, color: "#FFFF64", bg: "#FFFF6420" },
  ].filter(Boolean) as { name: string; url: string; color: string; bg: string }[];

  const relationshipLabels: Record<string, string> = {
    samples: "Samples",
    sampled_in: "Sampled in",
    interpolates: "Interpolates",
    interpolated_by: "Interpolated by",
    cover_of: "Cover of",
    covered_by: "Covered by",
    remix_of: "Remix of",
    remixed_by: "Remixed by",
    live_version_of: "Live version of",
    performed_live_as: "Performed live as",
    translation_of: "Translation of",
    translations: "Translations",
  };

  return (
    <AppShell>
      {artColors && (
        <div
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-1000"
          style={{
            background: [
              `radial-gradient(ellipse 60% 50% at 20% 0%, rgba(${artColors.primary}, 0.35) 0%, transparent 70%)`,
              `radial-gradient(ellipse 50% 40% at 80% 0%, rgba(${artColors.secondary}, 0.3) 0%, transparent 70%)`,
              `radial-gradient(ellipse 40% 30% at 50% 10%, rgba(${artColors.tertiary}, 0.2) 0%, transparent 60%)`,
            ].join(", "),
          }}
        />
      )}
      <div className="relative z-10 flex flex-col items-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-3xl">

          {/* === VINYL RECORD HERO === */}
          <div className="flex flex-col sm:flex-row gap-8 items-center sm:items-start">

            {/* Vinyl record */}
            <div className="shrink-0 relative">
              {/* Outer vinyl disc */}
              <div
                className={`relative h-56 w-56 sm:h-64 sm:w-64 rounded-full ${playing ? "animate-[spin_8s_linear_infinite]" : ""}`}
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
                  boxShadow: "0 0 0 1px #1f1f23, 0 8px 32px rgba(0,0,0,0.5)",
                }}
              >
                {/* Center label (album art) */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="h-[42%] w-[42%] rounded-full overflow-hidden ring-2 ring-[#2a2a2e] shadow-inner">
                    {displayImage ? (
                      <img src={displayImage} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full bg-surface flex items-center justify-center">
                        <Music className="h-8 w-8 text-muted" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Spindle hole */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-background ring-1 ring-[#2a2a2e]" />
              </div>

              {/* Play/Pause overlay */}
              {track.previewUrl && (
                <button
                  onClick={togglePreview}
                  className="absolute inset-0 flex items-center justify-center rounded-full bg-black/0 hover:bg-black/30 transition-colors group"
                >
                  <div className="h-12 w-12 rounded-full bg-accent/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg backdrop-blur-sm">
                    {playing ? (
                      <Pause className="h-5 w-5 text-white" fill="white" />
                    ) : (
                      <Play className="h-5 w-5 text-white ml-0.5" fill="white" />
                    )}
                  </div>
                </button>
              )}
            </div>

            {/* Track info — record sleeve style */}
            <div className="flex-1 text-center sm:text-left sm:pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent/80 mb-2">
                &#9673; Side A
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight mb-3">
                {track.name}
              </h1>
              <p className="text-lg text-muted-foreground">
                <Link href={`/artist/${track.artist.slug}`} className="hover:text-foreground transition-colors underline underline-offset-4 decoration-border hover:decoration-accent">
                  {track.artist.name}
                </Link>
              </p>
              {track.album && (
                <p className="text-sm text-muted mt-1.5">
                  from{" "}
                  <Link href={`/album/${track.album.slug}`} className="hover:text-foreground transition-colors underline underline-offset-4 decoration-border hover:decoration-accent italic">
                    {track.album.name}
                  </Link>
                </p>
              )}
              {track.durationMs > 0 && (
                <p className="text-xs text-muted mt-3 font-mono tracking-wider">
                  {Math.floor(track.durationMs / 60000)}:{String(Math.floor((track.durationMs % 60000) / 1000)).padStart(2, "0")}
                </p>
              )}

              {/* Preview button (mobile / no-hover fallback) */}
              {track.previewUrl && (
                <button
                  onClick={togglePreview}
                  className="mt-5 sm:hidden inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover shadow-md"
                >
                  {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {playing ? "Pause" : "Play Preview"}
                </button>
              )}

              {/* External links as badges */}
              {externalLinks.length > 0 && (
                <div className="mt-6">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted mb-3">Available on</p>
                  <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                    {externalLinks.map((link) => (
                      <a
                        key={link.name}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all hover:scale-105"
                        style={{ backgroundColor: link.bg, color: link.color, border: `1px solid ${link.color}30` }}
                      >
                        {link.name}
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* === GENIUS LOADING === */}
          {geniusLoading && (
            <div className="mt-10 flex justify-center">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
            </div>
          )}

          {/* === LYRICS — LINER NOTES === */}
          {lyricsLoading && !lyrics && (
            <div className="mt-10 flex items-center gap-2 text-sm text-muted">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted border-t-accent" />
              Loading liner notes...
            </div>
          )}

          {lyrics && (
            <div className="mt-12">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-px flex-1 bg-border" />
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">Liner Notes</h2>
                <div className="h-px flex-1 bg-border" />
              </div>
              <div
                className="rounded-2xl p-6 sm:p-8"
                style={{
                  backgroundColor: "#1a1915",
                  border: "1px solid #2a2820",
                }}
              >
                <pre className={`whitespace-pre-wrap font-sans text-sm leading-relaxed ${!lyricsExpanded ? "max-h-80 overflow-hidden" : ""}`} style={{ color: "#d4cfc0" }}>
                  {lyrics}
                </pre>
                {!lyricsExpanded && lyrics.split("\n").length > 20 && (
                  <div className="mt-2 h-16 bg-gradient-to-t from-[#1a1915] to-transparent -mt-16 relative z-10" />
                )}
                {lyrics.split("\n").length > 20 && (
                  <button
                    onClick={() => setLyricsExpanded(!lyricsExpanded)}
                    className="mt-3 text-sm font-medium hover:underline"
                    style={{ color: "#b8a67e" }}
                  >
                    {lyricsExpanded ? "Show less" : "Read full lyrics"}
                  </button>
                )}
                {track?.geniusUrl && (
                  <p className="mt-4 text-xs" style={{ color: "#6b6355" }}>
                    Lyrics via{" "}
                    <a href={track.geniusUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:opacity-80" style={{ color: "#b8a67e" }}>
                      Genius
                    </a>
                  </p>
                )}
              </div>
            </div>
          )}

          {/* === CREDITS — ALBUM BACK SLEEVE === */}
          {genius?.song && (
            <div className="mt-12 space-y-10">
              {(genius.song.writersAndProducers.writers.length > 0 || genius.song.writersAndProducers.producers.length > 0) && (
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="h-px flex-1 bg-border" />
                    <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">Credits</h2>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <div className="rounded-2xl bg-surface ring-1 ring-border p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {genius.song.writersAndProducers.writers.length > 0 && (
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted mb-2">Written by</p>
                        <div className="space-y-1">
                          {genius.song.writersAndProducers.writers.map((w, i) => (
                            <p key={i} className="text-sm text-muted-foreground">{w}</p>
                          ))}
                        </div>
                      </div>
                    )}
                    {genius.song.writersAndProducers.producers.length > 0 && (
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted mb-2">Produced by</p>
                        <div className="space-y-1">
                          {genius.song.writersAndProducers.producers.map((p, i) => (
                            <p key={i} className="text-sm text-muted-foreground">{p}</p>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Song Connections — groove-textured cards */}
              {genius.song.relationships.length > 0 && (
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="h-px flex-1 bg-border" />
                    <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">Connections</h2>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <div className="space-y-3">
                    {genius.song.relationships.map((rel) => (
                      <div
                        key={rel.type}
                        className="rounded-2xl bg-surface ring-1 ring-border p-5 overflow-hidden relative"
                      >
                        {/* Subtle groove texture */}
                        <div
                          className="absolute inset-0 opacity-[0.03] pointer-events-none"
                          style={{
                            backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 3px, #fff 3px, #fff 4px)",
                          }}
                        />
                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent/70 mb-3 relative">
                          {relationshipLabels[rel.type] ?? rel.type.replace(/_/g, " ")}
                        </p>
                        <div className="space-y-2 relative">
                          {rel.songs.map((s, i) => (
                            <a key={i} href={s.url} target="_blank" rel="noopener noreferrer"
                              className="flex items-center justify-between group text-sm hover:text-accent transition-colors">
                              <span>
                                {s.title} <span className="text-muted">— {s.artist}</span>
                              </span>
                              <ExternalLink className="h-3 w-3 text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
                            </a>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Annotations — groove-textured cards */}
              {genius.annotations.length > 0 && (
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="h-px flex-1 bg-border" />
                    <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">Annotations</h2>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <div className="space-y-3">
                    {genius.annotations.slice(0, 5).map((ann, i) => (
                      <div
                        key={i}
                        className="rounded-2xl bg-surface ring-1 ring-border p-5 overflow-hidden relative"
                      >
                        <div
                          className="absolute inset-0 opacity-[0.03] pointer-events-none"
                          style={{
                            backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 3px, #fff 3px, #fff 4px)",
                          }}
                        />
                        <p className="text-sm text-accent/80 mb-2 italic relative">
                          &ldquo;{ann.referentText}&rdquo;
                        </p>
                        <p className="text-sm text-muted-foreground leading-relaxed relative">
                          {ann.body.length > 300 ? ann.body.slice(0, 300) + "…" : ann.body}
                        </p>
                        {ann.votes > 0 && (
                          <p className="text-xs text-muted mt-3 relative">{ann.votes} upvote{ann.votes !== 1 ? "s" : ""}</p>
                        )}
                      </div>
                    ))}
                    {track.geniusUrl && (
                      <a href={track.geniusUrl} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm text-accent hover:underline">
                        View all on Genius
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
