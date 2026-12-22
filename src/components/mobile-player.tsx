"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Music, Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1, ChevronDown, ListMusic } from "lucide-react";
import { useYouTubePlayer } from "@/lib/youtube-player-context";

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function MobilePlayer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const yt = useYouTubePlayer();
  const seekRef = useRef<HTMLDivElement>(null);
  const [seekDragging, setSeekDragging] = useState(false);
  const [dragPosition, setDragPosition] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  // Swipe-to-dismiss state
  const dragHandleRef = useRef<HTMLDivElement>(null);
  const swipeStartY = useRef(0);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const isSwiping = useRef(false);

  // Animate in/out
  useEffect(() => {
    if (open) {
      setMounted(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setVisible(true));
      });
    } else {
      setVisible(false);
      const t = setTimeout(() => setMounted(false), 300);
      return () => clearTimeout(t);
    }
  }, [open]);

  if (!mounted) return null;

  const track = yt.track;
  const position = seekDragging ? dragPosition : yt.position;
  const duration = yt.duration;
  const progress = duration > 0 ? position / duration : 0;

  const commitSeek = useCallback((pct: number) => {
    if (yt.duration > 0) {
      yt.seek(pct * yt.duration);
    }
  }, [yt]);

  const handleSeekDown = useCallback((e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    e.preventDefault();
    e.stopPropagation();
    setSeekDragging(true);
    const rect = seekRef.current!.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setDragPosition(pct * duration);
  }, [duration]);

  // Seek drag listeners
  useEffect(() => {
    if (!seekDragging) return;
    const getClientX = (e: MouseEvent | TouchEvent) => "touches" in e ? e.touches[0]?.clientX ?? 0 : e.clientX;
    const onMove = (e: MouseEvent | TouchEvent) => {
      const rect = seekRef.current?.getBoundingClientRect();
      if (!rect || duration <= 0) return;
      const pct = Math.max(0, Math.min(1, (getClientX(e) - rect.left) / rect.width));
      setDragPosition(pct * duration);
    };
    const onUp = (e: MouseEvent | TouchEvent) => {
      setSeekDragging(false);
      const rect = seekRef.current?.getBoundingClientRect();
      if (!rect || duration <= 0) return;
      const clientX = "changedTouches" in e ? e.changedTouches[0]?.clientX ?? 0 : e.clientX;
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      commitSeek(pct);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onUp);
    };
  }, [seekDragging, duration, commitSeek]);

  // Swipe-to-dismiss handlers
  const onSwipeStart = useCallback((e: React.TouchEvent) => {
    swipeStartY.current = e.touches[0].clientY;
    isSwiping.current = true;
    setSwipeOffset(0);
  }, []);

  const onSwipeMove = useCallback((e: React.TouchEvent) => {
    if (!isSwiping.current) return;
    const dy = e.touches[0].clientY - swipeStartY.current;
    if (dy > 0) setSwipeOffset(dy);
  }, []);

  const onSwipeEnd = useCallback(() => {
    if (!isSwiping.current) return;
    isSwiping.current = false;
    if (swipeOffset > 120) {
      onClose();
    }
    setSwipeOffset(0);
  }, [swipeOffset, onClose]);

  const remaining = duration > 0 ? duration - position : 0;
  const queueRemaining = yt.queue.length - (yt.queueIndex + 1);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col"
      style={{
        transform: visible && swipeOffset === 0
          ? "translateY(0)"
          : visible
            ? `translateY(${swipeOffset}px)`
            : "translateY(100%)",
        transition: isSwiping.current ? "none" : "transform 300ms cubic-bezier(0.32, 0.72, 0, 1)",
        willChange: "transform",
      }}
    >
      {/* Background with blurred album art */}
      <div className="absolute inset-0 bg-background">
        {track?.image && (
          <div
            className="absolute inset-0 opacity-30 blur-[80px] saturate-150 scale-150"
            style={{ backgroundImage: `url(${track.image})`, backgroundSize: "cover", backgroundPosition: "center" }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/70 to-background" />
      </div>

      {/* Content */}
      <div className="relative flex flex-col flex-1 overflow-hidden">
        {/* Drag handle + close button */}
        <div
          ref={dragHandleRef}
          className="flex items-center justify-center pt-3 pb-1 shrink-0"
          onTouchStart={onSwipeStart}
          onTouchMove={onSwipeMove}
          onTouchEnd={onSwipeEnd}
        >
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        <div className="flex items-center justify-between px-5 pb-2 shrink-0">
          <button
            onClick={onClose}
            aria-label="Close player"
            className="flex h-11 w-11 items-center justify-center rounded-full -ml-2 active:bg-white/10 transition-colors"
          >
            <ChevronDown className="h-6 w-6 text-muted" />
          </button>
          <p className="text-xs font-medium text-muted uppercase tracking-widest">Now Playing</p>
          <button
            aria-label="Queue"
            className="relative flex h-11 w-11 items-center justify-center rounded-full -mr-2 active:bg-white/10 transition-colors"
          >
            <ListMusic className="h-5 w-5 text-muted" />
            {queueRemaining > 0 && (
              <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-white">
                {queueRemaining}
              </span>
            )}
          </button>
        </div>

        {/* Album art */}
        <div className="flex-1 flex items-center justify-center px-10 py-4 min-h-0">
          {track?.image ? (
            <img
              src={track.image}
              alt=""
              className="w-full max-w-[320px] aspect-square rounded-2xl object-cover shadow-2xl shadow-black/60 ring-1 ring-white/10"
            />
          ) : (
            <div className="w-full max-w-[320px] aspect-square rounded-2xl bg-surface flex items-center justify-center ring-1 ring-white/10">
              <Music className="h-20 w-20 text-muted/40" />
            </div>
          )}
        </div>

        {/* Track info */}
        <div className="px-8 shrink-0">
          <h2 className="text-xl font-bold truncate">{track?.name ?? "Not Playing"}</h2>
          <p className="text-sm text-muted truncate mt-0.5">{track?.artistName ?? ""}</p>
          {track?.albumName && (
            <p className="text-xs text-muted/60 truncate mt-0.5">{track.albumName}</p>
          )}
        </div>

        {/* Seek bar */}
        <div className="px-8 mt-5 shrink-0">
          <div
            ref={seekRef}
            role="slider"
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(position)}
            className={`relative h-8 w-full flex items-center ${duration > 0 ? "cursor-pointer" : "cursor-default"}`}
            onMouseDown={duration > 0 ? handleSeekDown : undefined}
            onTouchStart={duration > 0 ? handleSeekDown : undefined}
          >
            <div className="relative h-[5px] w-full rounded-full bg-white/[0.12]">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-foreground transition-[width] duration-75"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
            {duration > 0 && (
              <div
                className="absolute h-4 w-4 rounded-full bg-foreground shadow-lg -translate-x-1/2 pointer-events-none"
                style={{ left: `${progress * 100}%` }}
              />
            )}
          </div>
          <div className="flex justify-between mt-0.5">
            <span className="text-[11px] font-mono text-muted/60">{formatTime(position)}</span>
            <span className="text-[11px] font-mono text-muted/60">-{formatTime(remaining)}</span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-5 mt-4 px-8 shrink-0">
          <button
            onClick={() => yt.toggleShuffle()}
            aria-label={yt.shuffle ? "Disable shuffle" : "Enable shuffle"}
            className={`flex h-11 w-11 items-center justify-center rounded-full active:bg-white/10 transition-colors ${
              yt.shuffle ? "text-accent" : "text-muted"
            }`}
          >
            <Shuffle className="h-5 w-5" />
          </button>

          <button
            onClick={() => yt.skipPrev()}
            aria-label="Previous track"
            className="flex h-12 w-12 items-center justify-center rounded-full active:bg-white/10 transition-colors text-foreground"
          >
            <SkipBack className="h-7 w-7" fill="currentColor" />
          </button>

          <button
            onClick={() => yt.playing ? yt.pause() : yt.resume()}
            aria-label={yt.playing ? "Pause" : "Play"}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-foreground text-background active:scale-95 transition-transform"
          >
            {yt.playing ? (
              <Pause className="h-7 w-7" fill="currentColor" />
            ) : (
              <Play className="h-7 w-7 ml-1" fill="currentColor" />
            )}
          </button>

          <button
            onClick={() => yt.skipNext()}
            aria-label="Next track"
            className="flex h-12 w-12 items-center justify-center rounded-full active:bg-white/10 transition-colors text-foreground"
          >
            <SkipForward className="h-7 w-7" fill="currentColor" />
          </button>

          <button
            onClick={() => yt.cycleRepeat()}
            aria-label={`Repeat: ${yt.repeatMode}`}
            className={`flex h-11 w-11 items-center justify-center rounded-full active:bg-white/10 transition-colors ${
              yt.repeatMode !== "off" ? "text-accent" : "text-muted"
            }`}
          >
            {yt.repeatMode === "one" ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
          </button>
        </div>

        {/* Bottom safe area spacer */}
        <div className="shrink-0 h-8" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }} />
      </div>
    </div>
  );
}
