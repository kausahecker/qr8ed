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

export default function ConnectionsPage() {
  const [desktop, setDesktop] = useState<DesktopInfo | null>(null);

  useEffect(() => {
    fetch("/api/connections")
      .then((r) => r.json())
      .then((d) => setDesktop(d.desktop ?? { installed: false }))
      .catch(() => setDesktop({ installed: false }));
  }, []);

  const isInstalled = desktop?.installed;

  return (
    <AppShell>
      <div className="p-4 sm:p-6">
        <h2 className="text-lg font-semibold mb-6">Connections</h2>
        <div className="flex flex-col gap-4 max-w-lg">
          {/* qr8ed for Windows */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
                  {/* Windows logo */}
                  <svg className="h-5 w-5" viewBox="0 0 256 256">
                    <path fill="#0078D4" d="M0 36.357L104.62 22.11l.045 100.914-104.57.595zm104.57 98.293l.076 101.002L.063 221.93l-.013-87.376zm12.85-114.952L255.996 0v123.49l-138.576 1.1zm138.576 112.725L255.95 256l-138.53-19.064-.16-99.608z"/>
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">qr8ed for Windows</p>
                  <p className="text-xs text-muted">
                    {isInstalled
                      ? `Last active ${desktop?.lastSeen ? timeAgo(desktop.lastSeen) : "recently"}${desktop?.device ? ` · ${desktop.device}` : ""}`
                      : "Desktop app with activity tracking"}
                  </p>
                </div>
              </div>
              {isInstalled ? (
                <span className="rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-1.5 text-xs font-medium text-green-400">
                  Installed
                </span>
              ) : (
                <a
                  href="/download"
                  className="rounded-lg border border-accent/30 px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/10"
                >
                  Download
                </a>
              )}
            </div>
            <p className="text-xs text-muted">
              {isInstalled
                ? "Auto-detecting what you’re playing and tracking it automatically."
                : "Get the full qr8ed experience as a desktop app. Auto-detects what you’re playing and tracks it automatically — just sign in."}
            </p>
          </div>

          {/* Spotify */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#1DB95420" }}>
                  <svg className="h-6 w-6" viewBox="0 0 24 24">
                    <path fill="#1DB954" d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">Spotify</p>
                  <p className="text-xs text-muted">Activity tracking &amp; playlist import</p>
                </div>
              </div>
              <span className="rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-1.5 text-xs font-medium text-green-400">
                Connected
              </span>
            </div>
            <p className="text-xs text-muted">
              Activity detection via the desktop app and playlist importing for your library.
            </p>
          </div>

          {/* Genius */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#FFFF6420" }}>
                  <span className="text-lg font-black" style={{ color: "#FFFF64" }}>G</span>
                </div>
                <div>
                  <p className="text-sm font-medium">Genius</p>
                  <p className="text-xs text-muted">Lyrics, song credits, annotations &amp; connections</p>
                </div>
              </div>
              <span className="rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-1.5 text-xs font-medium text-green-400">
                Connected
              </span>
            </div>
            <p className="text-xs text-muted">
              Powering lyrics, writer and producer credits, song samples &amp; covers, and community annotations on every track page.
            </p>
          </div>

          {/* Apple Music / iTunes */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#FA233B20" }}>
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path fill="#FA233B" d="M23.994 6.124a9.23 9.23 0 0 0-.24-2.19c-.317-1.31-1.062-2.31-2.18-3.043A5.022 5.022 0 0 0 19.7.165a10.104 10.104 0 0 0-1.898-.122C17.337.01 16.873 0 16.455 0H7.547c-.418 0-.882.01-1.35.043A10.075 10.075 0 0 0 4.3.165a5.022 5.022 0 0 0-1.875.726C1.31 1.613.564 2.613.247 3.924A9.23 9.23 0 0 0 .007 6.112C-.006 6.577 0 7.043 0 7.508v8.984c0 .465-.006.93.007 1.396a9.23 9.23 0 0 0 .24 2.19c.317 1.31 1.062 2.31 2.18 3.043A5.022 5.022 0 0 0 4.3 23.835c.63.098 1.264.14 1.898.157.468.012.934.012 1.35.012h8.908c.418 0 .882 0 1.35-.012a10.075 10.075 0 0 0 1.898-.157 5.022 5.022 0 0 0 1.875-.726c1.115-.724 1.862-1.724 2.18-3.043a9.23 9.23 0 0 0 .24-2.19c.012-.465.006-.93.006-1.396V7.508c0-.465.006-.93-.007-1.384zM17.11 12.09v4.552c0 .478-.086.95-.27 1.395-.295.713-.773 1.222-1.47 1.5a3.076 3.076 0 0 1-1.169.236c-1.19.012-2.19-.822-2.35-1.978-.168-1.167.503-2.288 1.602-2.68.396-.14.804-.21 1.213-.27.46-.066.922-.122 1.38-.2.265-.046.418-.198.455-.46a.572.572 0 0 0 .007-.104V9.586a.527.527 0 0 0-.004-.09c-.035-.234-.168-.36-.4-.315l-4.5.924a.355.355 0 0 0-.297.344v6.114c0 .5-.074.993-.27 1.456-.298.705-.775 1.207-1.47 1.48a3.076 3.076 0 0 1-1.173.231c-1.193.009-2.195-.83-2.35-1.985-.157-1.168.52-2.282 1.614-2.668.39-.137.794-.207 1.2-.264.46-.066.922-.122 1.38-.2.345-.06.49-.238.517-.586V7.26c0-.234.012-.467.062-.697.098-.46.372-.762.818-.866L15.172 4.5c.157-.035.318-.058.48-.058.37.012.613.24.66.614.012.097.004.195.004.293v6.741h-.006z"/>
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">Apple Music</p>
                  <p className="text-xs text-muted">Artwork, links &amp; metadata</p>
                </div>
              </div>
              <span className="rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-1.5 text-xs font-medium text-green-400">
                Connected
              </span>
            </div>
            <p className="text-xs text-muted">
              Provides high-quality album artwork and Apple Music links for all tracks.
            </p>
          </div>

          {/* Deezer */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#A238FF20" }}>
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path fill="#A238FF" d="M18.81 4.636V3.05h5.19v1.587H18.81zm0 3.38V6.428h5.19v1.587H18.81zm0 3.38V9.809h5.19v1.587H18.81zm0 3.382v-1.588h5.19v1.588H18.81zm0 3.38v-1.587h5.19v1.587H18.81zm0 3.381v-1.587h5.19v1.587H18.81zM9.405 11.396V9.809h5.19v1.587h-5.19zm0 3.382v-1.588h5.19v1.588h-5.19zm0 3.38v-1.587h5.19v1.587h-5.19zm0 3.381v-1.587h5.19v1.587h-5.19zM0 14.778v-1.588h5.19v1.588H0zm0 3.38v-1.587h5.19v1.587H0zm0 3.381v-1.587h5.19v1.587H0z"/>
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">Deezer</p>
                  <p className="text-xs text-muted">Track previews, links &amp; metadata</p>
                </div>
              </div>
              <span className="rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-1.5 text-xs font-medium text-green-400">
                Connected
              </span>
            </div>
            <p className="text-xs text-muted">
              Provides 30-second track previews and Deezer links for all tracks.
            </p>
          </div>

          {/* MusicBrainz */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#BA478F20" }}>
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path fill="#BA478F" d="M12 0C5.372 0 0 5.372 0 12s5.372 12 12 12 12-5.372 12-12S18.628 0 12 0zm0 1.6A10.39 10.39 0 0 1 22.4 12 10.39 10.39 0 0 1 12 22.4 10.39 10.39 0 0 1 1.6 12 10.39 10.39 0 0 1 12 1.6zm0 3.2a7.19 7.19 0 0 0-7.2 7.2 7.19 7.19 0 0 0 7.2 7.2 7.19 7.19 0 0 0 7.2-7.2 7.19 7.19 0 0 0-7.2-7.2zm0 1.6a5.59 5.59 0 0 1 5.6 5.6 5.59 5.59 0 0 1-5.6 5.6A5.59 5.59 0 0 1 6.4 12 5.59 5.59 0 0 1 12 6.4zm0 3.2a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z"/>
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">MusicBrainz</p>
                  <p className="text-xs text-muted">Music database &amp; fallback artwork</p>
                </div>
              </div>
              <span className="rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-1.5 text-xs font-medium text-green-400">
                Connected
              </span>
            </div>
            <p className="text-xs text-muted">
              Open music database providing MBIDs and fallback cover artwork via Cover Art Archive.
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
