"use client";

import { useEffect, useState, useRef, useCallback } from "react";

type LrcLine = { time: number; text: string };

function parseLrc(lrc: string): LrcLine[] {
  const lines: LrcLine[] = [];
  for (const raw of lrc.split("\n")) {
    const match = raw.match(/^\[(\d{2}):(\d{2})\.(\d{2,3})\]\s*(.*)/);
    if (!match) continue;
    const mins = parseInt(match[1]);
    const secs = parseInt(match[2]);
    const ms = match[3].length === 2 ? parseInt(match[3]) * 10 : parseInt(match[3]);
    const time = mins * 60 + secs + ms / 1000;
    const text = match[4].trim();
    if (text) lines.push({ time, text });
  }
  return lines;
}

function usePlaybackPosition(trackName: string | null, artistName: string | null) {
  const [position, setPosition] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isCurrentTrack, setIsCurrentTrack] = useState(false);
  const localTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastPollPosition = useRef<number>(0);
  const lastPollTime = useRef<number>(0);

  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

  const poll = useCallback(async () => {
    try {
      // Desktop: use native SMTC
      if (typeof window !== "undefined" && window.deviceConnector?.mediaTimestamp) {
        const ts = await window.deviceConnector.mediaTimestamp();
        if (!ts?.isAvailable || !ts.timeline) {
          setIsCurrentTrack(false);
          return;
        }
        const status = await window.deviceConnector.mediaStatus?.();
        if (status && trackName && artistName) {
          const match = normalize(status.title).includes(normalize(trackName))
            && normalize(status.artist).includes(normalize(artistName));
          setIsCurrentTrack(match);
          if (!match) return;
        }
        setPosition(ts.timeline.position);
        setIsPlaying(ts.playbackStatus === "playing");
        lastPollPosition.current = ts.timeline.position;
        lastPollTime.current = Date.now();
        return;
      }

      // Web: poll server
      const res = await fetch("/api/media-status");
      const { state } = await res.json();
      if (!state || !trackName || !artistName) {
        setIsCurrentTrack(false);
        return;
      }
      const match = state.track && state.artist
        && normalize(state.track).includes(normalize(trackName))
        && normalize(state.artist).includes(normalize(artistName));
      setIsCurrentTrack(match);
      if (!match) return;
      setPosition(state.position ?? 0);
      setIsPlaying(state.playbackStatus === "playing");
      lastPollPosition.current = state.position ?? 0;
      lastPollTime.current = Date.now();
    } catch {
      // ignore
    }
  }, [trackName, artistName]);

  useEffect(() => {
    poll();
    const interval = setInterval(poll, 2000);
    return () => clearInterval(interval);
  }, [poll]);

  // Local timer to interpolate between polls
  useEffect(() => {
    if (localTimer.current) clearInterval(localTimer.current);
    if (isPlaying && isCurrentTrack) {
      localTimer.current = setInterval(() => {
        const elapsed = (Date.now() - lastPollTime.current) / 1000;
        setPosition(lastPollPosition.current + elapsed);
      }, 100);
    }
    return () => { if (localTimer.current) clearInterval(localTimer.current); };
  }, [isPlaying, isCurrentTrack]);

  return { position, isPlaying, isCurrentTrack };
}

export default function SyncedLyrics({
  syncedLyrics,
  plainLyrics,
  trackName,
  artistName,
  annotations,
}: {
  syncedLyrics: string;
  plainLyrics?: string | null;
  trackName: string;
  artistName: string;
  annotations?: { body: string; referentText: string; votes: number }[];
}) {
  const lines = parseLrc(syncedLyrics);
  const { position, isPlaying, isCurrentTrack } = usePlaybackPosition(trackName, artistName);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeLineRef = useRef<HTMLDivElement>(null);
  const [userScrolled, setUserScrolled] = useState(false);
  const scrollTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (lines.length === 0) return null;

  const currentIndex = position != null
    ? lines.reduce((acc, line, i) => (line.time <= position ? i : acc), -1)
    : -1;

  // Auto-scroll to active line
  useEffect(() => {
    if (userScrolled || !activeLineRef.current || !containerRef.current) return;
    activeLineRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [currentIndex, userScrolled]);

  // Detect manual scroll
  const handleScroll = useCallback(() => {
    setUserScrolled(true);
    if (scrollTimeout.current) clearTimeout(scrollTimeout.current);
    scrollTimeout.current = setTimeout(() => setUserScrolled(false), 5000);
  }, []);

  if (!isCurrentTrack) {
    // Not playing this track — show static plain lyrics or synced text without highlighting
    const staticText = plainLyrics || lines.map((l) => l.text).join("\n");
    return (
      <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed" style={{ color: "#d4cfc0" }}>
        {staticText}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="relative max-h-[60vh] overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent"
      style={{ scrollBehavior: "smooth" }}
    >
      <div className="space-y-1 py-4">
        {lines.map((line, i) => {
          const isActive = i === currentIndex;
          const isPast = i < currentIndex;
          const isFuture = i > currentIndex;

          return (
            <div
              key={i}
              ref={isActive ? activeLineRef : undefined}
              className="transition-all duration-300 ease-out px-2 py-1.5 rounded-lg"
              style={{
                color: isActive ? "#ffffff" : isPast ? "#6b6355" : "#8a8275",
                fontSize: isActive ? "1.125rem" : "0.9375rem",
                fontWeight: isActive ? 600 : 400,
                opacity: isActive ? 1 : isPast ? 0.5 : 0.7,
                transform: isActive ? "scale(1.02)" : "scale(1)",
                transformOrigin: "left center",
                backgroundColor: isActive ? "rgba(255,255,255,0.05)" : "transparent",
              }}
            >
              {line.text}
            </div>
          );
        })}
      </div>

      {/* Live indicator */}
      {isPlaying && (
        <div className="sticky bottom-0 left-0 right-0 flex items-center justify-center gap-2 py-2 bg-gradient-to-t from-[#1a1915] to-transparent">
          <div className="flex items-center gap-1">
            <span className="block h-2 w-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-[10px] uppercase tracking-widest text-green-500/80 font-medium">Live</span>
          </div>
        </div>
      )}
    </div>
  );
}
