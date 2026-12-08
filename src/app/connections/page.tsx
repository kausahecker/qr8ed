"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/app-shell";

function timeAgo(ts: string) {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

type DesktopInfo = {
  installed: boolean;
  lastSeen?: string;
  device?: string;
};

type ClientInfo = {
  clientId: string;
  device: string | null;
  app: string | null;
  lastSeen: string;
};

export default function ConnectionsPage() {
  const [desktop, setDesktop] = useState<DesktopInfo | null>(null);
  const [clients, setClients] = useState<ClientInfo[]>([]);

  useEffect(() => {
    fetch("/api/connections")
      .then((r) => r.json())
      .then((d) => {
        setDesktop(d.desktop ?? { installed: false });
        setClients(d.clients ?? []);
      })
      .catch(() => setDesktop({ installed: false }));
  }, []);

  const isInstalled = desktop?.installed;

  return (
    <AppShell>
      <div className="p-4 sm:p-6">
        <h2 className="text-xl font-bold tracking-tight mb-6">Connections</h2>
        <div className="flex flex-col gap-3 max-w-lg">
          {/* qr8ed for Windows */}
          <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
                  <svg className="h-5 w-5" viewBox="0 0 256 256">
                    <path fill="#0078D4" d="M0 36.357L104.62 22.11l.045 100.914-104.57.595zm104.57 98.293l.076 101.002L.063 221.93l-.013-87.376zm12.85-114.952L255.996 0v123.49l-138.576 1.1zm138.576 112.725L255.95 256l-138.53-19.064-.16-99.608z"/>
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">qr8ed for Windows</p>
                  <p className="text-xs text-muted-foreground">
                    {isInstalled
                      ? `Last active ${desktop?.lastSeen ? timeAgo(desktop.lastSeen) : "recently"}${desktop?.device ? ` · ${desktop.device}` : ""}`
                      : "Desktop app with activity tracking"}
                  </p>
                </div>
              </div>
              {isInstalled ? (
                <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                  Installed
                </span>
              ) : (
                <a
                  href="/download"
                  className="rounded-full ring-1 ring-accent/30 px-3 py-1 text-[11px] font-medium text-accent transition-colors hover:bg-accent/10"
                >
                  Download
                </a>
              )}
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {isInstalled
                ? "Auto-detecting what you're playing and tracking it automatically."
                : "Get the full qr8ed experience as a desktop app. Auto-detects what you're playing and tracks it automatically — just sign in."}
            </p>
            {clients.length > 1 && (
              <div className="mt-3 pt-3 border-t border-border space-y-2">
                <p className="text-[10px] font-semibold text-muted uppercase tracking-wider">Connected clients</p>
                {clients.map((c) => (
                  <div key={c.clientId} className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      {c.device || c.app || c.clientId.slice(0, 8)}
                    </span>
                    <span className="text-muted-foreground/60">{timeAgo(c.lastSeen)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Spotify */}
          <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#1DB95420" }}>
                  <img src="/icons/spotify.svg" alt="Spotify" className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-medium">Spotify</p>
                  <p className="text-xs text-muted-foreground">Activity tracking &amp; playlist import</p>
                </div>
              </div>
              <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                Connected
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Activity detection via the desktop app and playlist importing for your library.
            </p>
          </div>

          {/* Genius */}
          <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#FFFF6420" }}>
                  <img src="/icons/genius.svg" alt="Genius" className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-medium">Genius</p>
                  <p className="text-xs text-muted-foreground">Lyrics, song credits, annotations &amp; connections</p>
                </div>
              </div>
              <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                Connected
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Powering lyrics, writer and producer credits, song samples &amp; covers, and community annotations on every track page.
            </p>
          </div>

          {/* Apple Music / iTunes */}
          <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#FA233B20" }}>
                  <img src="/icons/applemusic.svg" alt="Apple Music" className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-medium">Apple Music</p>
                  <p className="text-xs text-muted-foreground">Artwork, links &amp; metadata</p>
                </div>
              </div>
              <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                Connected
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Provides high-quality album artwork and Apple Music links for all tracks.
            </p>
          </div>

          {/* Deezer */}
          <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#A238FF20" }}>
                  <img src="/icons/deezer.svg" alt="Deezer" className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium">Deezer</p>
                  <p className="text-xs text-muted-foreground">Track previews, links &amp; metadata</p>
                </div>
              </div>
              <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                Connected
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Provides 30-second track previews and Deezer links for all tracks.
            </p>
          </div>

          {/* MusicBrainz */}
          <div className="rounded-xl ring-1 ring-border bg-surface p-4 transition-all hover:ring-accent/20">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#BA478F20" }}>
                  <img src="/icons/musicbrainz.svg" alt="MusicBrainz" className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-medium">MusicBrainz</p>
                  <p className="text-xs text-muted-foreground">Music database &amp; fallback artwork</p>
                </div>
              </div>
              <span className="rounded-full ring-1 ring-green-500/30 bg-green-500/10 px-3 py-1 text-[11px] font-medium text-green-400">
                Connected
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Open music database providing MBIDs and fallback cover artwork via Cover Art Archive.
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
