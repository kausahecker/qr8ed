"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useMediaSSE } from "@/lib/use-media-sse";

type LrcLine = { time: number; text: string };
type Annotation = { body: string; referentText: string; votes: number };

function AnnotatedText({ text, annotations }: { text: string; annotations: Annotation[] }) {
  if (!annotations.length) return <>{text}</>;
  const matches: { start: number; end: number; index: number }[] = [];
  annotations.forEach((ann, i) => {
    if (!ann.referentText) return;
    const idx = text.toLowerCase().indexOf(ann.referentText.toLowerCase());
    if (idx !== -1) matches.push({ start: idx, end: idx + ann.referentText.length, index: i });
  });
  matches.sort((a, b) => a.start - b.start);
  const cleaned: typeof matches = [];
  for (const m of matches) {
    if (cleaned.length === 0 || m.start >= cleaned[cleaned.length - 1].end) cleaned.push(m);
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
              style={{ borderColor: "rgba(184,166,126,0.3)" }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#b8a67e"; e.currentTarget.style.backgroundColor = "rgba(184,166,126,0.15)"; e.currentTarget.style.borderRadius = "2px"; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = "rgba(184,166,126,0.3)"; e.currentTarget.style.backgroundColor = "transparent"; e.currentTarget.style.borderRadius = ""; }}
            >
              {seg.text}
            </span>
            <span
              className="pointer-events-none opacity-0 group-hover/ann:pointer-events-auto group-hover/ann:opacity-100 transition-opacity duration-200 absolute left-0 top-full z-50 mt-1 w-72 sm:w-80 rounded-xl px-4 py-3 text-sm leading-relaxed shadow-xl"
              style={{ backgroundColor: "#1a1510", border: "1px solid #3a3425", color: "#e8e0d0", whiteSpace: "normal" }}
            >
              <span className="block text-xs font-semibold uppercase tracking-widest mb-1.5" style={{ color: "#b8a67e" }}>Annotation</span>
              {ann.body.length > 400 ? ann.body.slice(0, 400) + "…" : ann.body}
              {ann.votes > 0 && <span className="block text-xs mt-2" style={{ color: "#8a7d6a" }}>{ann.votes} upvote{ann.votes !== 1 ? "s" : ""}</span>}
            </span>
          </span>
        );
      })}
    </>
  );
}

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
                backgroundColor: "#1a1510",
                border: "1px solid #3a3425",
                color: "#e8e0d0",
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

function usePlaybackPosition(trackName: string | null, artistName: string | null, isLive?: boolean) {
  const [position, setPosition] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isCurrentTrack, setIsCurrentTrack] = useState(false);
  const localTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastPollPosition = useRef<number>(0);
  const lastPollTime = useRef<number>(0);

  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

  // Desktop: poll native SMTC for precise timestamps
  const poll = useCallback(async () => {
    try {
      if (typeof window === "undefined" || !window.deviceConnector?.mediaTimestamp) return;
      const ts = await window.deviceConnector.mediaTimestamp();
      if (!ts?.isAvailable || !ts.timeline) {
        setIsCurrentTrack(false);
        return;
      }
      if (!isLive) {
        const status = await window.deviceConnector.mediaStatus?.();
        if (status && trackName && artistName) {
          const match = normalize(status.title).includes(normalize(trackName))
            && normalize(status.artist).includes(normalize(artistName));
          setIsCurrentTrack(match);
          if (!match) return;
        }
      } else {
        setIsCurrentTrack(true);
      }
      setPosition(ts.timeline.position);
      setIsPlaying(ts.playbackStatus === "playing");
      lastPollPosition.current = ts.timeline.position;
      lastPollTime.current = Date.now();
    } catch {}
  }, [trackName, artistName, isLive]);

  useEffect(() => {
    if (window.deviceConnector?.mediaTimestamp) {
      poll();
      const interval = setInterval(poll, 2000);
      return () => clearInterval(interval);
    }
  }, [poll]);

  // Web: use shared SSE media state for real-time position from desktop
  const sseState = useMediaSSE();

  useEffect(() => {
    if (typeof window === "undefined" || (window as unknown as { deviceConnector?: { mediaTimestamp?: unknown } }).deviceConnector?.mediaTimestamp) return;
    if (!sseState) return;

    if (!isLive) {
      if (trackName && artistName && sseState.track && sseState.artist) {
        const nt = normalize(trackName);
        const na = normalize(artistName);
        const st = normalize(sseState.track);
        const sa = normalize(sseState.artist);
        const match = (st.includes(nt) || nt.includes(st))
          && (sa.includes(na) || na.includes(sa));
        setIsCurrentTrack(match);
        if (!match) return;
      } else {
        setIsCurrentTrack(true);
      }
    } else {
      setIsCurrentTrack(true);
    }
    setPosition(sseState.position ?? 0);
    setIsPlaying(sseState.playbackStatus === "playing");
    lastPollPosition.current = sseState.position ?? 0;
    lastPollTime.current = Date.now();
  }, [sseState, trackName, artistName, isLive]);

  // Local timer to interpolate between updates for smooth scrolling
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
  isLive,
}: {
  syncedLyrics: string;
  plainLyrics?: string | null;
  trackName: string;
  artistName: string;
  annotations?: { body: string; referentText: string; votes: number }[];
  isLive?: boolean;
}) {
  const lines = parseLrc(syncedLyrics);
  const { position, isPlaying, isCurrentTrack } = usePlaybackPosition(trackName, artistName, isLive);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeLineRef = useRef<HTMLSpanElement>(null);
  const [userScrolled, setUserScrolled] = useState(false);
  const scrollTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentIndex = lines.length > 0 && position != null
    ? lines.reduce((acc, line, i) => (line.time <= position ? i : acc), -1)
    : -1;

  // Auto-scroll to active line — only when container has its own scrollbar
  useEffect(() => {
    if (userScrolled || !activeLineRef.current || !containerRef.current) return;
    const c = containerRef.current;
    if (c.scrollHeight <= c.clientHeight) return;
    const lineTop = activeLineRef.current.offsetTop;
    const target = lineTop - c.clientHeight / 2;
    c.scrollTo({ top: target, behavior: "smooth" });
  }, [currentIndex, userScrolled]);

  // Detect manual scroll
  const handleScroll = useCallback(() => {
    setUserScrolled(true);
    if (scrollTimeout.current) clearTimeout(scrollTimeout.current);
    scrollTimeout.current = setTimeout(() => setUserScrolled(false), 5000);
  }, []);

  if (lines.length === 0) return null;

  if (!isCurrentTrack) {
    const staticText = plainLyrics || lines.map((l) => l.text).join("\n");
    return (
      <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed" style={{ color: "#d4cfc0" }}>
        {annotations?.length ? (
          <AnnotatedText text={staticText} annotations={annotations} />
        ) : (
          staticText
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="relative max-h-[60vh] overflow-y-auto overflow-x-hidden whitespace-pre-wrap font-sans text-sm leading-relaxed scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent"
      style={{ scrollBehavior: "smooth", color: "#d4cfc0" }}
    >
      {lines.map((line, i) => {
        const isActive = i === currentIndex;
        const isPast = i < currentIndex;

        return (
          <span key={i}>
            <span
              ref={isActive ? activeLineRef : undefined}
              className="transition-colors duration-300 ease-out"
              style={{
                color: isActive ? "#ffffff" : isPast ? "#6b6355" : "#d4cfc0",
                fontWeight: isActive ? 600 : 400,
                opacity: isActive ? 1 : isPast ? 0.5 : 0.7,
              }}
            >
              {annotations?.length ? (
                <AnnotatedLine text={line.text} annotations={annotations} isActive={isActive} />
              ) : (
                line.text
              )}
            </span>
            {i < lines.length - 1 ? "\n" : ""}
          </span>
        );
      })}
    </div>
  );
}
