"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChevronUp, Music, Pause, Play, SkipForward } from "lucide-react";
import Waveform, { generateWaveform } from "@/components/waveform";
import { useImageColors } from "@/lib/use-image-color";
import SaveButton from "@/components/save-button";

type SnippetItem = {
  trackName: string;
  artistName: string;
  releaseName: string | null;
  image: string | null;
  previewUrl: string;
  waveform: number[];
  slug: string;
  sourceLabel: string;
};

export default function SnippetDiscoverPage() {
  return (
    <Suspense fallback={
      <div className="fixed inset-0 bg-background flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
      </div>
    }>
      <SnippetDiscoverContent />
    </Suspense>
  );
}

function SnippetDiscoverContent() {
  const { key } = useParams<{ key: string }>();
  const router = useRouter();
  const [snippets, setSnippets] = useState<SnippetItem[]>([]);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [transitioning, setTransitioning] = useState(false);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number>(0);
  const touchStartRef = useRef<{ y: number; t: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const goToNextRef = useRef<() => void>(() => {});

  useEffect(() => {
    fetch(`/api/collections/snippets?key=${encodeURIComponent(key)}`)
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((data) => {
        setSnippets(data.snippets ?? []);
        setTitle(data.title ?? "");
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [key]);

  const current = snippets[currentIndex] ?? null;
  const artColors = useImageColors(current?.image ?? null);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setPlaying(false);
    setProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [stopAudio]);

  const updateProgress = useCallback(() => {
    const a = audioRef.current;
    if (!a || a.paused) return;
    const dur = a.duration || 30;
    setProgress(dur > 0 ? Math.min(1, a.currentTime / dur) : 0);
    rafRef.current = requestAnimationFrame(updateProgress);
  }, []);

  const computeAndSaveWaveform = useCallback(async (item: SnippetItem, index: number) => {
    if (item.waveform.length > 0) return;
    try {
      const response = await fetch(item.previewUrl);
      const arrayBuffer = await response.arrayBuffer();
      const audioContext = new AudioContext();
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
      const wf = generateWaveform(audioBuffer);
      audioContext.close();
      setSnippets((prev) => {
        const next = [...prev];
        next[index] = { ...next[index], waveform: wf };
        return next;
      });
      fetch(`/api/music/track/${item.slug}/waveform`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ waveform: wf }),
      }).catch(() => {});
    } catch {}
  }, []);

  const playSnippet = useCallback((item: SnippetItem) => {
    stopAudio();
    const a = new Audio(item.previewUrl);
    audioRef.current = a;
    a.addEventListener("ended", () => {
      setPlaying(false);
      setProgress(1);
      setTimeout(() => goToNextRef.current(), 500);
    });
    a.play().then(() => {
      setPlaying(true);
      rafRef.current = requestAnimationFrame(updateProgress);
    }).catch(() => setPlaying(false));
  }, [stopAudio, updateProgress]);

  useEffect(() => {
    if (current && !loading) {
      const timer = setTimeout(() => playSnippet(current), 300);
      computeAndSaveWaveform(current, currentIndex);
      return () => clearTimeout(timer);
    }
  }, [currentIndex, loading, current, playSnippet, computeAndSaveWaveform]);

  const togglePlay = () => {
    if (!audioRef.current || !current) return;
    if (playing) {
      audioRef.current.pause();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      setPlaying(false);
    } else {
      if (progress >= 1) {
        audioRef.current.currentTime = 0;
        setProgress(0);
      }
      audioRef.current.play().catch(() => {});
      setPlaying(true);
      rafRef.current = requestAnimationFrame(updateProgress);
    }
  };

  const handleSeek = (pct: number) => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = pct * (audioRef.current.duration || 30);
    setProgress(pct);
  };

  const goToNext = useCallback(() => {
    if (currentIndex >= snippets.length - 1 || transitioning) return;
    setTransitioning(true);
    stopAudio();
    setTimeout(() => {
      setCurrentIndex((i) => i + 1);
      setTransitioning(false);
    }, 300);
  }, [currentIndex, snippets.length, transitioning, stopAudio]);

  goToNextRef.current = goToNext;

  const goToPrev = useCallback(() => {
    if (currentIndex <= 0 || transitioning) return;
    setTransitioning(true);
    stopAudio();
    setTimeout(() => {
      setCurrentIndex((i) => i - 1);
      setTransitioning(false);
    }, 300);
  }, [currentIndex, transitioning, stopAudio]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = { y: e.touches[0].clientY, t: Date.now() };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const dy = touchStartRef.current.y - e.touches[0].clientY;
    setSwipeOffset(dy);
  };

  const handleTouchEnd = () => {
    if (!touchStartRef.current) return;
    const dy = swipeOffset;
    const velocity = Math.abs(dy) / (Date.now() - touchStartRef.current.t);
    if (dy > 60 || velocity > 0.5) {
      goToNext();
    } else if (dy < -60 || velocity > 0.5) {
      goToPrev();
    }
    touchStartRef.current = null;
    setSwipeOffset(0);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === " ") {
        e.preventDefault();
        if (e.key === "ArrowDown") goToNext();
        else if (e.key === "ArrowUp") goToPrev();
        else togglePlay();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  if (loading) {
    return (
      <div className="fixed inset-0 bg-background flex flex-col items-center justify-center gap-4 z-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
        <p className="text-sm text-muted">Loading snippets...</p>
      </div>
    );
  }

  if (error || snippets.length === 0) {
    return (
      <div className="fixed inset-0 bg-background flex flex-col items-center justify-center gap-4 z-50">
        <Music className="h-12 w-12 text-muted opacity-30" />
        <p className="text-sm text-muted">{error ? "Failed to load snippets" : "No snippets available"}</p>
        <button onClick={() => router.back()} className="text-sm text-accent hover:underline">Go back</button>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 bg-background z-50 overflow-hidden select-none"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Background gradient */}
      {artColors && (
        <div
          className="absolute inset-0 transition-all duration-1000"
          style={{
            background: [
              `radial-gradient(ellipse 100% 100% at 50% 30%, rgba(${artColors.primary}, 0.4) 0%, transparent 60%)`,
              `radial-gradient(ellipse 80% 80% at 20% 70%, rgba(${artColors.secondary}, 0.25) 0%, transparent 50%)`,
              `radial-gradient(ellipse 80% 80% at 80% 60%, rgba(${artColors.tertiary}, 0.2) 0%, transparent 50%)`,
            ].join(", "),
          }}
        />
      )}

      {/* Top bar */}
      <div className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between px-4 pt-[env(safe-area-inset-top,0px)] h-14">
        <button onClick={() => { stopAudio(); router.back(); }} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors press">
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Back</span>
        </button>
        <div className="text-center flex-1 mx-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent truncate">{title}</p>
          <p className="text-[10px] text-muted">{currentIndex + 1} / {snippets.length}</p>
        </div>
        <button
          onClick={goToNext}
          disabled={currentIndex >= snippets.length - 1}
          className="p-2 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors press"
        >
          <SkipForward className="h-4 w-4" />
        </button>
      </div>

      {/* Main content */}
      <div
        className={`absolute inset-0 flex flex-col items-center justify-center px-6 transition-all duration-300 ${transitioning ? "opacity-0 scale-95" : "opacity-100 scale-100"}`}
        style={{ transform: swipeOffset !== 0 ? `translateY(${-swipeOffset * 0.3}px)` : undefined }}
      >
        {/* Vinyl record */}
        <div className="relative mb-8">
          <div
            className={`relative h-56 w-56 sm:h-72 sm:w-72 rounded-full ${playing ? "animate-[spin_8s_linear_infinite]" : ""}`}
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
              boxShadow: "0 0 0 1px #1f1f23, 0 12px 48px rgba(0,0,0,0.6)",
            }}
          >
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-[42%] w-[42%] rounded-full overflow-hidden ring-2 ring-[#2a2a2e] shadow-inner">
                {current?.image ? (
                  <img src={current.image} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full bg-surface flex items-center justify-center">
                    <Music className="h-10 w-10 text-muted" />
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
            <div className="h-14 w-14 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity shadow-lg backdrop-blur-sm bg-accent/90">
              {playing ? (
                <Pause className="h-6 w-6 text-white" fill="white" />
              ) : (
                <Play className="h-6 w-6 text-white ml-0.5" fill="white" />
              )}
            </div>
          </button>
        </div>

        {/* Track info */}
        <div className="text-center max-w-sm w-full mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight mb-1 line-clamp-2">
            {current?.trackName}
          </h1>
          <Link
            href={`/track/${current?.slug}`}
            onClick={stopAudio}
            className="text-lg text-muted-foreground hover:text-foreground transition-colors"
          >
            {current?.artistName}
          </Link>
          {current?.releaseName && (
            <p className="text-sm text-muted mt-1 italic">{current.releaseName}</p>
          )}
          {current?.sourceLabel && current.sourceLabel !== current.trackName && (
            <p className="text-[10px] text-muted mt-2 uppercase tracking-[0.15em]">
              via {current.sourceLabel}
            </p>
          )}
        </div>

        {/* Waveform */}
        {current && current.waveform.length > 0 && (
          <div className="w-full max-w-sm mb-6">
            <Waveform
              waveform={current.waveform}
              progress={progress}
              onSeek={handleSeek}
              variant="full"
              isPlaying={playing}
            />
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-3">
          <SaveButton
            type="track"
            entityId={current?.slug ?? ""}
            name={current?.trackName ?? ""}
            artist={current?.artistName ?? ""}
            image={current?.image ?? undefined}
            slug={current?.slug ?? ""}
          />
          <Link
            href={`/track/${current?.slug}`}
            onClick={stopAudio}
            className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ring-1 ring-border text-muted-foreground hover:text-foreground hover:bg-white/[0.04] transition-all press"
          >
            Full Track
          </Link>
        </div>
      </div>

      {/* Swipe hint */}
      {currentIndex < snippets.length - 1 && (
        <div className="absolute bottom-8 left-0 right-0 flex flex-col items-center gap-1 text-muted animate-bounce pointer-events-none">
          <ChevronUp className="h-5 w-5" />
          <p className="text-[10px] uppercase tracking-[0.15em]">Swipe up for next</p>
        </div>
      )}

      {/* Progress dots */}
      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col gap-1.5 z-30">
        {snippets.map((_, i) => (
          <button
            key={i}
            onClick={() => {
              if (i !== currentIndex && !transitioning) {
                setTransitioning(true);
                stopAudio();
                setTimeout(() => {
                  setCurrentIndex(i);
                  setTransitioning(false);
                }, 300);
              }
            }}
            className={`rounded-full transition-all ${i === currentIndex ? "h-6 w-1.5 bg-accent" : "h-1.5 w-1.5 bg-muted/40 hover:bg-muted"}`}
          />
        ))}
      </div>
    </div>
  );
}
