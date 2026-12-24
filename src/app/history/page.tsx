"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Music, Loader2, Clock, Play, Radio, Monitor, Smartphone, ChevronDown } from "lucide-react";
import AppShell from "@/components/app-shell";

type HistoryItem = {
  id: string;
  track: string;
  artist: string;
  release: string | null;
  image: string | null;
  device: string | null;
  app: string | null;
  source: string;
  clientId: string | null;
  timestamp: string;
};

function titleCase(s: string) {
  return s === s.toLowerCase() ? s.replace(/\b\w/g, c => c.toUpperCase()) : s;
}

function toSlug(track: string, artist: string) {
  const raw = `${artist}-${track}`.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  return raw || "track";
}

function relativeTime(ts: string): string {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function dateLabel(ts: string): string {
  const d = new Date(ts);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  const tsDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());

  if (tsDay.getTime() === today.getTime()) return "Today";
  if (tsDay.getTime() === yesterday.getTime()) return "Yesterday";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function SourceBadge({ source, clientId, app }: { source: string; clientId?: string | null; app?: string | null }) {
  const isAndroidQr8ed = source === "android-play" || (source === "youtube" && clientId === "android");
  const isWindowsQr8ed = source === "windows-play" || (source === "youtube" && clientId === "windows");
  const isWebQr8ed = source === "web-play" || (source === "youtube" && clientId !== "android" && clientId !== "windows");
  const isWindowsScrobble = source === "windows-scrobble" || source === "device-connector" || source === "scrobbler";
  const isAndroidScrobble = source === "android-scrobble" || source === "android-media-listener";

  if (isAndroidQr8ed) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[9px] font-medium text-purple-400 bg-purple-400/10 px-1.5 py-0.5 rounded-full" title="Played on qr8ed (Android)">
        <Smartphone className="h-2.5 w-2.5" />
        qr8ed
      </span>
    );
  }
  if (isWindowsQr8ed) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[9px] font-medium text-purple-400 bg-purple-400/10 px-1.5 py-0.5 rounded-full" title="Played on qr8ed (Windows)">
        <Monitor className="h-2.5 w-2.5" />
        qr8ed
      </span>
    );
  }
  if (isWebQr8ed) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[9px] font-medium text-purple-400 bg-purple-400/10 px-1.5 py-0.5 rounded-full" title="Played on qr8ed (Web)">
        <Play className="h-2.5 w-2.5" />
        qr8ed
      </span>
    );
  }
  if (isWindowsScrobble) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[9px] font-medium text-purple-400 bg-purple-400/10 px-1.5 py-0.5 rounded-full" title={app ? `Scrobbled from ${app} (Windows)` : "Windows scrobble"}>
        <Monitor className="h-2.5 w-2.5" />
        {app || "Windows"}
      </span>
    );
  }
  if (isAndroidScrobble) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[9px] font-medium text-purple-400 bg-purple-400/10 px-1.5 py-0.5 rounded-full" title={app ? `Scrobbled from ${app} (Phone)` : "Phone scrobble"}>
        <Smartphone className="h-2.5 w-2.5" />
        {app || "Phone"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 text-[9px] font-medium text-purple-400 bg-purple-400/10 px-1.5 py-0.5 rounded-full">
      <Radio className="h-2.5 w-2.5" />
      {source}
    </span>
  );
}

export default function HistoryPage() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPage = useCallback(async (p: number, append: boolean) => {
    if (append) setLoadingMore(true); else setLoading(true);
    try {
      const res = await fetch(`/api/scrobble/history?page=${p}&limit=50`);
      const data = await res.json();
      if (append) {
        setItems((prev) => [...prev, ...(data.items ?? [])]);
      } else {
        setItems(data.items ?? []);
      }
      setPage(data.page ?? p);
      setTotalPages(data.totalPages ?? 1);
      setTotal(data.total ?? 0);
    } catch {
      setError("Failed to load history. Try again later.");
    }
    setLoading(false);
    setLoadingMore(false);
  }, []);

  useEffect(() => {
    fetchPage(1, false);
    const onScrobbled = () => setTimeout(() => fetchPage(1, false), 1000);
    window.addEventListener("qr8ed:scrobbled", onScrobbled);
    return () => window.removeEventListener("qr8ed:scrobbled", onScrobbled);
  }, [fetchPage]);

  const grouped = new Map<string, HistoryItem[]>();
  for (const item of items) {
    const label = dateLabel(item.timestamp);
    const arr = grouped.get(label);
    if (arr) arr.push(item);
    else grouped.set(label, [item]);
  }

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10">
            <Clock className="h-5 w-5 text-accent" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Listening History</h1>
            {total > 0 && (
              <p className="text-xs text-muted-foreground">{total.toLocaleString()} {total === 1 ? "listen" : "listens"}</p>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Clock className="h-14 w-14 mb-3 opacity-30" />
            <p className="text-sm font-medium">{error}</p>
            <button
              onClick={() => { setError(null); fetchPage(1, false); }}
              className="mt-3 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover active:bg-accent-hover transition-colors press"
            >
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Clock className="h-14 w-14 mb-3 opacity-30" />
            <p className="text-sm font-medium">No listening history yet</p>
            <p className="text-xs mt-1 opacity-60">Start playing music and your listens will appear here</p>
          </div>
        ) : (
          <>
            {Array.from(grouped.entries()).map(([label, groupItems]) => (
              <div key={label} className="mb-6">
                <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-sm py-1.5 mb-1">
                  <h2 className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{label}</h2>
                </div>
                <div className="space-y-0.5">
                  {groupItems.map((item) => (
                    <Link
                      key={item.id}
                      href={`/track/${toSlug(item.track, item.artist)}?track=${encodeURIComponent(item.track)}&artist=${encodeURIComponent(item.artist)}${item.release ? `&release=${encodeURIComponent(item.release)}` : ""}`}
                      className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-surface-hover active:bg-surface-hover transition-colors group press"
                    >
                      {item.image ? (
                        <img src={item.image} alt="" className="h-10 w-10 rounded-md object-cover ring-1 ring-border/30 shrink-0" />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-surface-hover ring-1 ring-border/30 shrink-0">
                          <Music className="h-4 w-4 text-muted" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate group-hover:text-accent group-active:text-accent transition-colors">{item.track}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {titleCase(item.artist)}
                          {item.release ? ` · ${item.release}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <SourceBadge source={item.source} clientId={item.clientId} app={item.app} />
                        <span className="text-[10px] text-muted-foreground/60 font-mono w-14 text-right">{relativeTime(item.timestamp)}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}

            {page < totalPages && (
              <div className="flex justify-center py-6">
                <button
                  onClick={() => fetchPage(page + 1, true)}
                  disabled={loadingMore}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-surface-hover hover:bg-white/[0.08] active:bg-white/[0.08] text-sm font-medium text-muted-foreground hover:text-foreground active:text-foreground transition-colors disabled:opacity-50 press"
                >
                  {loadingMore ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                  Load more
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
