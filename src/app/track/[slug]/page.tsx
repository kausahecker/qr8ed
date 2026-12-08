"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app-shell";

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
        <p className="text-lg font-medium">Track not found</p>
        <Link href="/discover" className="mt-2 text-sm text-accent hover:underline">Search for music</Link>
      </div>
    </AppShell>
  );

  const displayImage = track.image ?? track.album?.image;
  const externalLinks = [
    track.spotifyUrl && { name: "Spotify", url: track.spotifyUrl, color: "#1DB954" },
    track.itunesUrl && { name: "Apple Music", url: track.itunesUrl, color: "#FC3C44" },
    track.deezerUrl && { name: "Deezer", url: track.deezerUrl, color: "#A238FF" },
    track.geniusUrl && { name: "Genius", url: track.geniusUrl, color: "#FFFF64" },
  ].filter(Boolean) as { name: string; url: string; color: string }[];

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
      <div className="flex flex-col items-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-2xl">
          <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-start">
            {/* Album Art */}
            <div className="shrink-0">
              {displayImage ? (
                <img src={displayImage} alt="" className="h-48 w-48 sm:h-56 sm:w-56 rounded-xl object-cover shadow-lg" />
              ) : (
                <div className="flex h-48 w-48 sm:h-56 sm:w-56 items-center justify-center rounded-xl bg-surface shadow-lg">
                  <svg className="h-16 w-16 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z" />
                  </svg>
                </div>
              )}
            </div>

            {/* Track Info */}
            <div className="flex-1 text-center sm:text-left">
              <p className="text-xs font-medium text-muted uppercase tracking-wider mb-1">Track</p>
              <h1 className="text-2xl sm:text-3xl font-bold mb-2">{track.name}</h1>
              <p className="text-lg text-muted">
                <Link href={`/artist/${track.artist.slug}`} className="hover:text-accent transition-colors">
                  {track.artist.name}
                </Link>
              </p>
              {track.album && (
                <p className="text-sm text-muted mt-1">
                  <Link href={`/album/${track.album.slug}`} className="hover:text-accent transition-colors">
                    {track.album.name}
                  </Link>
                </p>
              )}
              {track.durationMs > 0 && (
                <p className="text-xs text-muted mt-2">
                  {Math.floor(track.durationMs / 60000)}:{String(Math.floor((track.durationMs % 60000) / 1000)).padStart(2, "0")}
                </p>
              )}

              {/* Preview */}
              {track.previewUrl && (
                <button
                  onClick={togglePreview}
                  className="mt-4 flex items-center gap-2 rounded-full bg-accent px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover mx-auto sm:mx-0"
                >
                  {playing ? (
                    <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>
                  ) : (
                    <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                  )}
                  {playing ? "Pause Preview" : "Play Preview"}
                </button>
              )}

              {/* External Links */}
              {externalLinks.length > 0 && (
                <div className="mt-6">
                  <p className="text-xs font-medium text-muted uppercase tracking-wider mb-2">Listen on</p>
                  <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                    {externalLinks.map((link) => (
                      <a
                        key={link.name}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-full border border-border px-4 py-1.5 text-sm font-medium transition-colors hover:bg-surface-hover"
                        style={{ borderColor: link.color + "40" }}
                      >
                        {link.name}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Genius: Credits, Annotations, Relationships */}
          {geniusLoading && (
            <div className="mt-8 flex justify-center">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-accent" />
            </div>
          )}

          {/* Lyrics */}
          {lyricsLoading && !lyrics && (
            <div className="mt-8 flex items-center gap-2 text-sm text-muted">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted border-t-accent" />
              Loading lyrics...
            </div>
          )}

          {lyrics && (
            <div className="mt-10">
              <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">Lyrics</h2>
              <div className="rounded-xl border border-border bg-surface p-5">
                <pre className={`whitespace-pre-wrap font-sans text-sm leading-relaxed ${!lyricsExpanded ? "max-h-80 overflow-hidden" : ""}`}>
                  {lyrics}
                </pre>
                {lyrics.split("\n").length > 20 && (
                  <button
                    onClick={() => setLyricsExpanded(!lyricsExpanded)}
                    className="mt-3 text-sm text-accent hover:underline"
                  >
                    {lyricsExpanded ? "Show less" : "Show full lyrics"}
                  </button>
                )}
                {track?.geniusUrl && (
                  <p className="mt-3 text-xs text-muted">
                    Lyrics provided by <a href={track.geniusUrl} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">Genius</a>
                  </p>
                )}
              </div>
            </div>
          )}

          {genius?.song && (
            <div className="mt-10 space-y-8">
              {/* Credits */}
              {(genius.song.writersAndProducers.writers.length > 0 || genius.song.writersAndProducers.producers.length > 0) && (
                <div>
                  <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">Credits</h2>
                  <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                    {genius.song.writersAndProducers.writers.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-muted mb-1">Writers</p>
                        <p className="text-sm">{genius.song.writersAndProducers.writers.join(", ")}</p>
                      </div>
                    )}
                    {genius.song.writersAndProducers.producers.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-muted mb-1">Producers</p>
                        <p className="text-sm">{genius.song.writersAndProducers.producers.join(", ")}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Song Relationships */}
              {genius.song.relationships.length > 0 && (
                <div>
                  <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">Song Connections</h2>
                  <div className="space-y-3">
                    {genius.song.relationships.map((rel) => (
                      <div key={rel.type} className="rounded-xl border border-border bg-surface p-4">
                        <p className="text-xs font-medium text-muted mb-2">{relationshipLabels[rel.type] ?? rel.type.replace(/_/g, " ")}</p>
                        <div className="space-y-1.5">
                          {rel.songs.map((s, i) => (
                            <a key={i} href={s.url} target="_blank" rel="noopener noreferrer"
                              className="block text-sm hover:text-accent transition-colors">
                              {s.title} <span className="text-muted">— {s.artist}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Annotations */}
              {genius.annotations.length > 0 && (
                <div>
                  <h2 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">Annotations</h2>
                  <div className="space-y-3">
                    {genius.annotations.slice(0, 5).map((ann, i) => (
                      <div key={i} className="rounded-xl border border-border bg-surface p-4">
                        <p className="text-xs font-medium text-accent mb-2 italic">&ldquo;{ann.referentText}&rdquo;</p>
                        <p className="text-sm text-muted leading-relaxed">{ann.body.length > 300 ? ann.body.slice(0, 300) + "…" : ann.body}</p>
                        {ann.votes > 0 && (
                          <p className="text-xs text-muted mt-2">{ann.votes} upvote{ann.votes !== 1 ? "s" : ""}</p>
                        )}
                      </div>
                    ))}
                    {track.geniusUrl && (
                      <a href={track.geniusUrl} target="_blank" rel="noopener noreferrer"
                        className="inline-block text-sm text-accent hover:underline">
                        View all on Genius &rarr;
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
