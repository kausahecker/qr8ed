"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/app-shell";
import { useImageColors } from "@/lib/use-image-color";
import { Music, Play, Pause, ArrowLeft, ExternalLink } from "lucide-react";
import SaveButton from "@/components/save-button";
import Waveform, { generateWaveform } from "@/components/waveform";

type SnippetData = {
  id: string;
  previewUrl: string;
  waveform: number[];
  startTime: number;
  endTime: number;
  title: string | null;
  track: {
    id: string;
    name: string;
    slug: string;
    image: string | null;
    artist: { id: string; name: string; slug: string };
    release: { id: string; name: string; slug: string; image: string | null } | null;
  };
};

export default function SnippetPage() {
  return (
    <Suspense fallback={
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
      </div>
    }>
      <SnippetContent />
    </Suspense>
  );
}

function SnippetContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [snippet, setSnippet] = useState<SnippetData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number>(0);

  const track = snippet?.track ?? null;
  const artColors = useImageColors(track?.image ?? track?.release?.image ?? null);
  const displayImage = track?.image ?? track?.release?.image;
  const displayTitle = snippet?.title || (track ? `Snippet of ${track.name}` : "Snippet");
  const duration = snippet ? snippet.endTime - snippet.startTime : 0;

  useEffect(() => {
    fetch(`/api/snippets/${id}`)
      .then((r) => {
        if (!r.ok) { setNotFound(true); setLoading(false); return null; }
        return r.json();
      })
      .then((d) => {
        if (d?.snippet) {
          setSnippet(d.snippet);
          if (d.snippet.waveform.length === 0 && d.snippet.previewUrl) {
            fetch(d.snippet.previewUrl)
              .then((r) => r.arrayBuffer())
              .then((buf) => new AudioContext().decodeAudioData(buf))
              .then((audioBuffer) => {
                const wf = generateWaveform(audioBuffer);
                setSnippet((prev) => prev ? { ...prev, waveform: wf } : prev);
                fetch(`/api/music/track/${d.snippet.track.slug}/waveform`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ waveform: wf }),
                }).catch(() => {});
              })
              .catch(() => {});
          }
        }
        setLoading(false);
      })
      .catch(() => { setNotFound(true); setLoading(false); });
  }, [id]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const updateProgress = () => {
    const a = audioRef.current;
    if (!a || !snippet) return;
    const elapsed = a.currentTime - snippet.startTime;
    const dur = snippet.endTime - snippet.startTime;
    setProgress(dur > 0 ? Math.max(0, Math.min(1, elapsed / dur)) : 0);
    if (!a.paused) rafRef.current = requestAnimationFrame(updateProgress);
  };

  const togglePlay = () => {
    if (!snippet) return;

    if (audioRef.current) {
      if (playing) {
        audioRef.current.pause();
        setPlaying(false);
      } else {
        audioRef.current.play().catch(() => setPlaying(false));
        setPlaying(true);
        rafRef.current = requestAnimationFrame(updateProgress);
      }
      return;
    }

    const a = new Audio(snippet.previewUrl);
    audioRef.current = a;

    a.addEventListener("loadedmetadata", () => {
      if (snippet.startTime > 0) a.currentTime = snippet.startTime;
    });
    a.addEventListener("timeupdate", () => {
      if (a.currentTime >= snippet.endTime) {
        a.pause();
        a.currentTime = snippet.startTime;
        setPlaying(false);
        setProgress(0);
      }
    });
    a.addEventListener("ended", () => {
      setPlaying(false);
      setProgress(0);
    });

    a.play().catch(() => setPlaying(false));
    setPlaying(true);
    rafRef.current = requestAnimationFrame(updateProgress);
  };

  const handleSeek = (pct: number) => {
    if (!snippet || !audioRef.current) return;
    const dur = snippet.endTime - snippet.startTime;
    audioRef.current.currentTime = snippet.startTime + pct * dur;
    setProgress(pct);
  };

  if (loading) return (
    <AppShell>
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
      </div>
    </AppShell>
  );

  if (notFound || !snippet) return (
    <AppShell>
      <div className="flex flex-col items-center justify-center py-20 text-muted">
        <div className="mb-4 h-24 w-24 rounded-full bg-surface flex items-center justify-center ring-1 ring-border">
          <Music className="h-10 w-10" />
        </div>
        <p className="text-lg font-medium text-foreground">Snippet not found</p>
        <p className="mt-1 text-sm">This snippet doesn&apos;t exist or has been removed</p>
        <Link href="/discover" className="mt-4 text-sm text-accent hover:underline">Search the catalogue</Link>
      </div>
    </AppShell>
  );

  return (
    <AppShell>
      {artColors && (
        <div
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-1000"
          style={{
            background: [
              `radial-gradient(ellipse 80% 80% at 20% 0%, rgba(${artColors.primary}, 0.35) 0%, transparent 70%)`,
              `radial-gradient(ellipse 70% 70% at 80% 0%, rgba(${artColors.secondary}, 0.3) 0%, transparent 70%)`,
              `radial-gradient(ellipse 60% 60% at 50% 10%, rgba(${artColors.tertiary}, 0.2) 0%, transparent 60%)`,
            ].join(", "),
          }}
        />
      )}
      <div className="relative z-10 flex flex-col items-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-3xl lg:max-w-4xl">
          <button onClick={() => router.back()} className="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground active:text-foreground transition-colors press">
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>

          {/* Hero */}
          <div className="flex flex-col sm:flex-row gap-8 items-center sm:items-start">
            {/* Vinyl record (smaller) */}
            <div className="shrink-0 relative">
              <div
                className={`relative h-44 w-44 sm:h-52 sm:w-52 rounded-full ${playing ? "animate-[spin_8s_linear_infinite]" : ""}`}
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
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-background ring-1 ring-[#2a2a2e]" />
              </div>

              <button
                onClick={togglePlay}
                className="absolute inset-0 flex items-center justify-center rounded-full bg-black/0 hover:bg-black/30 active:bg-black/30 transition-colors group"
              >
                <div className="h-12 w-12 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity shadow-lg backdrop-blur-sm bg-accent/90">
                  {playing ? (
                    <Pause className="h-5 w-5 text-white" fill="white" />
                  ) : (
                    <Play className="h-5 w-5 text-white ml-0.5" fill="white" />
                  )}
                </div>
              </button>
            </div>

            {/* Info */}
            <div className="flex-1 text-center sm:text-left sm:pt-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent mb-2">Snippet</p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight mb-3">
                {displayTitle}
              </h1>
              <p className="text-lg text-muted-foreground">
                <Link href={`/artist/${track!.artist.slug}`} className="hover:text-foreground active:text-foreground transition-colors underline underline-offset-4 decoration-border hover:decoration-accent active:decoration-accent">
                  {track!.artist.name}
                </Link>
              </p>
              <p className="text-sm text-muted mt-1.5">
                from{" "}
                <Link href={`/track/${track!.slug}`} className="hover:text-foreground active:text-foreground transition-colors underline underline-offset-4 decoration-border hover:decoration-accent active:decoration-accent italic">
                  {track!.name}
                </Link>
              </p>
              {duration > 0 && (
                <p className="text-xs text-muted mt-3 font-mono tracking-wider">
                  {Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, "0")}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <SaveButton
                  type="snippet"
                  entityId={snippet.id}
                  name={displayTitle}
                  artist={track!.artist.name}
                  image={displayImage ?? undefined}
                  slug={snippet.id}
                />
                <Link
                  href={`/track/${track!.slug}`}
                  className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ring-1 ring-border text-muted-foreground hover:text-foreground hover:bg-white/[0.04] active:text-foreground active:bg-white/[0.04] transition-all press"
                >
                  <ExternalLink className="h-4 w-4" />
                  Full Track
                </Link>
              </div>
            </div>
          </div>

          {/* Waveform */}
          {snippet.waveform.length > 0 && (
            <div className="mt-12">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-px flex-1 bg-border" />
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">Audioform</h2>
                <div className="h-px flex-1 bg-border" />
              </div>

              <div className="rounded-2xl bg-surface ring-1 ring-border p-6">
                <div className="flex items-center gap-4 mb-4">
                  <button
                    onClick={togglePlay}
                    className="h-10 w-10 rounded-xl bg-accent/10 flex items-center justify-center ring-1 ring-accent/20 hover:bg-accent/20 active:bg-accent/20 transition-colors shrink-0 press"
                  >
                    {playing ? (
                      <Pause className="h-4 w-4 text-accent" fill="currentColor" />
                    ) : (
                      <Play className="h-4 w-4 text-accent ml-0.5" fill="currentColor" />
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{playing ? "Playing" : "Preview"}</p>
                    <p className="text-xs text-muted mt-0.5">
                      {duration > 0
                        ? `${Math.floor(progress * duration / 60)}:${String(Math.floor((progress * duration) % 60)).padStart(2, "0")} / ${Math.floor(duration / 60)}:${String(Math.floor(duration % 60)).padStart(2, "0")}`
                        : "Snippet"}
                    </p>
                  </div>
                </div>

                <Waveform
                  waveform={snippet.waveform}
                  progress={progress}
                  onSeek={handleSeek}
                  variant="full"
                  isPlaying={playing}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
