"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useState, useCallback } from "react";
import { Music, FolderOpen, Search, Users, Link2 } from "lucide-react";
import AppShell from "@/components/app-shell";
import EntityLink from "@/components/entity-link";

type HistoryEntry = {
  id: string;
  track: string;
  artist: string;
  album: string | null;
  image: string | null;
  device: string | null;
  app: string | null;
  source: string;
  timestamp: string;
};

const SOURCE_LABELS: Record<string, string> = {
  "device-connector": "Desktop App",
  scrobbler: "API",
  web: "Web",
};

function sourceLabel(source: string) {
  return SOURCE_LABELS[source] ?? source;
}

function timeAgo(ts: string) {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function Home() {
  const { data: session } = useSession();
  const firstName = session?.user?.name?.split(" ")[0];
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchActivity = useCallback(() => {
    fetch("/api/scrobble/activity")
      .then((r) => r.json())
      .then((d) => {
        setHistory(d.history ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchActivity();
    const interval = setInterval(fetchActivity, 10000);
    return () => clearInterval(interval);
  }, [fetchActivity]);

  return (
    <AppShell>
      <div className="flex flex-col items-center px-4 py-12 sm:px-6 sm:py-20">
        <div className="w-full max-w-3xl">
          {/* Welcome */}
          <div className="mb-12 text-center">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              Welcome back{firstName ? `, ${firstName}` : ""}
            </h1>
            <p className="mt-3 text-sm text-muted/80 tracking-wide">
              Your music, your way.
            </p>
          </div>

          {/* Recent History */}
          {history.length > 0 && (
            <div className="mb-12">
              <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-muted">
                Recent Activity
              </h2>
              <div className="rounded-xl ring-1 ring-border bg-surface/50 backdrop-blur-sm divide-y divide-border/50 overflow-hidden">
                {history.slice(0, 10).map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center gap-3.5 px-4 py-3 transition-all hover:bg-surface-hover hover:-translate-y-px"
                  >
                    <EntityLink track={h.track} artist={h.artist} album={h.album} type="track" className="shrink-0">
                      {h.image ? (
                        <img
                          src={h.image}
                          alt=""
                          className="h-10 w-10 rounded-md object-cover ring-1 ring-white/5"
                        />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-accent/10 ring-1 ring-accent/20">
                          <Music className="h-4 w-4 text-accent" />
                        </div>
                      )}
                    </EntityLink>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">
                        <EntityLink track={h.track} artist={h.artist} album={h.album} type="track" className="hover:text-accent transition-colors">
                          {h.track}
                        </EntityLink>
                      </p>
                      <p className="text-xs text-muted truncate">
                        <EntityLink artist={h.artist} type="artist" className="hover:text-accent transition-colors">
                          {h.artist}
                        </EntityLink>
                        {h.album && h.album.toLowerCase() !== h.track.toLowerCase() && (
                          <>
                            {" — "}
                            <EntityLink artist={h.artist} album={h.album} type="album" className="hover:text-accent transition-colors">
                              {h.album}
                            </EntityLink>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="ml-4 shrink-0 text-right">
                      <p className="text-xs font-medium text-muted">{timeAgo(h.timestamp)}</p>
                      <p className="text-[10px] text-muted/50">
                        {h.app ?? sourceLabel(h.source)}
                        {h.device && ` · ${h.device}`}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick links */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { href: "/library", icon: FolderOpen, label: "Library", sub: "Your playlists" },
              { href: "/discover", icon: Search, label: "Discover", sub: "Search & explore" },
              { href: "/friends", icon: Users, label: "Friends", sub: "See what friends play" },
              { href: "/connections", icon: Link2, label: "Connections", sub: "Linked accounts" },
            ].map(({ href, icon: Icon, label, sub }) => (
              <Link
                key={href}
                href={href}
                className="group flex flex-col items-center gap-3 rounded-xl ring-1 ring-border bg-surface/50 p-6 transition-all hover:ring-accent/40 hover:bg-surface-hover hover:scale-[1.02] hover:shadow-lg hover:shadow-accent/5"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-accent/20 to-accent/5 text-accent ring-1 ring-accent/20">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-semibold group-hover:text-accent transition-colors">{label}</p>
                  <p className="text-xs text-muted">{sub}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
