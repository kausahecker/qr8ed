"use client";

import { useEffect, useState, useRef, useCallback } from "react";

type LrcLine = { time: number; text: string };
type Annotation = { body: string; referentText: string; votes: number };

function AnnotatedLine({ text, annotations, isActive }: { text: string; annotations: Annotation[]; isActive: boolean }) {
  if (!annotations.length) return <>{text}</>;

  const matches: { start: number; end: number; index: number }[] = [];
  annotations.forEach((ann, i) => {
    if (!ann.referentText) return;
    // Match whole referent or partial (line-level match)
    const ref = ann.referentText.toLowerCase();
    const lineLower = text.toLowerCase();
    const idx = lineLower.indexOf(ref);
    if (idx !== -1) {
      matches.push({ start: idx, end: idx + ann.referentText.length, index: i });
      return;
    }
    // Also try if this line is a substring of the referent
    if (ref.includes(lineLower) && lineLower.length > 10) {
      matches.push({ start: 0, end: text.length, index: i });
    }
  });
  matches.sort((a, b) => a.start - b.start);

  const cleaned: typeof matches = [];
  for (const m of matches) {
    if (cleaned.length === 0 || m.start >= cleaned[cleaned.length - 1].end) {
      cleaned.push(m);
    }
  }

  if (cleaned.length === 0) return <>{text}</>;

  const segments: { text: string; annIdx: number | null }[] = [];
  let cursor = 0;
  for (const m of cleaned) {
    if (m.start > cursor) segments.push({ text: text.slice(cursor, m.start), annIdx: null });
    segments.push({ text: text.slice(m.start, m.end), annIdx: m.index });
    cursor = m.end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), annIdx: null });

  return (
    <>
      {segments.map((seg, i) => {
        if (seg.annIdx === null) return <span key={i}>{seg.text}</span>;
        const ann = annotations[seg.annIdx];
        return (
          <span key={i} className="group/ann relative inline">
            <span
              className="border-b-2 transition-colors cursor-help"
              style={{
                borderColor: isActive ? "rgba(255,255,255,0.3)" : "rgba(184,166,126,0.3)",
              }}
              onMouseEnter={(e) => {
                const el = e.currentTarget;
                el.style.borderColor = isActive ? "#ffffff" : "#b8a67e";
                el.style.backgroundColor = isActive ? "rgba(255,255,255,0.1)" : "rgba(184,166,126,0.15)";
                el.style.borderRadius = "2px";
              }}
              onMouseLeave={(e) => {
                const el = e.currentTarget;
                el.style.borderColor = isActive ? "rgba(255,255,255,0.3)" : "rgba(184,166,126,0.3)";
                el.style.backgroundColor = "transparent";
                el.style.borderRadius = "";
              }}
            >
              {seg.text}
            </span>
            <span
              className="pointer-events-none opacity-0 group-hover/ann:pointer-events-auto group-hover/ann:opacity-100 transition-opacity duration-200 absolute left-0 top-full z-50 mt-1 w-72 sm:w-80 rounded-xl px-4 py-3 text-sm leading-relaxed shadow-xl"
              style={{
                backgroundColor: "#252118",
                border: "1px solid #3a3425",
                color: "#c4b896",
                whiteSpace: "normal",
                fontWeight: 400,
                fontSize: "0.875rem",
              }}
            >
              <span className="block text-xs font-semibold uppercase tracking-widest mb-1.5" style={{ color: "#b8a67e" }}>
                Annotation
              </span>
              {ann.body.length > 400 ? ann.body.slice(0, 400) + "…" : ann.body}
              {ann.votes > 0 && (
                <span className="block text-xs mt-2" style={{ color: "#6b6355" }}>
                  {ann.votes} upvote{ann.votes !== 1 ? "s" : ""}
                </span>
              )}
            </span>
          </span>
        );
      })}
    </>
  );
}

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
    const staticLines = plainLyrics ? plainLyrics.split("\n") : lines.map((l) => l.text);
    return (
      <div className="font-sans text-sm leading-relaxed space-y-0.5" style={{ color: "#d4cfc0" }}>
        {staticLines.map((line, i) => (
          <div key={i}>
            {line.trim() === "" ? (
              <div className="h-3" />
            ) : annotations?.length ? (
              <AnnotatedLine text={line} annotations={annotations} isActive={false} />
            ) : (
              line
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="relative max-h-[60vh] overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent"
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
                transformOrigin: "left center",
                backgroundColor: isActive ? "rgba(255,255,255,0.05)" : "transparent",
              }}
            >
              {annotations?.length ? (
                <AnnotatedLine text={line.text} annotations={annotations} isActive={isActive} />
              ) : (
                line.text
              )}
            </div>
          );
        })}
      </div>

    </div>
  );
}
