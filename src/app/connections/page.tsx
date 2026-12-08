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
                  {/* Spotify logo */}
                  <svg className="h-6 w-6" viewBox="0 0 256 256">
                    <path fill="#1DB954" d="M128 0C57.308 0 0 57.309 0 128c0 70.696 57.309 128 128 128 70.697 0 128-57.304 128-128C256 57.314 198.697.007 127.998.007l.001-.006zm58.699 184.614c-2.293 3.76-7.215 4.952-10.975 2.644-30.053-18.357-67.885-22.515-112.44-12.335a7.981 7.981 0 0 1-9.552-6.007 7.968 7.968 0 0 1 6.01-9.544c48.76-11.14 90.583-6.344 124.323 14.276 3.76 2.308 4.943 7.215 2.634 10.966zm15.667-34.853c-2.89 4.695-9.034 6.178-13.726 3.289-34.406-21.148-86.853-27.273-127.548-14.92-5.278 1.588-10.852-1.405-12.449-6.678-1.584-5.272 1.406-10.839 6.68-12.432 46.428-14.106 104.144-7.273 143.769 17.015 4.692 2.89 6.175 9.034 3.274 13.726zm1.345-36.293C163.394 88.964 94.912 86.71 55.283 98.666c-6.332 1.91-13.016-1.662-14.93-7.994-1.906-6.334 1.666-13.019 7.998-14.927 45.494-13.717 121.072-11.071 168.818 16.804 5.69 3.37 7.56 10.68 4.19 16.37-3.364 5.693-10.676 7.564-16.368 4.19z"/>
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
                  {/* Genius logo - stylized "G" */}
                  <svg className="h-6 w-6" viewBox="0 0 256 256">
                    <path fill="#FFFF64" d="M187.59 200.17c-17.97 15.1-41.07 24.2-66.29 24.2-57.07 0-103.3-46.24-103.3-103.3 0-57.07 46.24-103.3 103.3-103.3 26.86 0 51.33 10.26 69.72 27.06l-29.9 31.39c-10.44-9.46-24.27-15.23-39.82-15.23-32.37 0-58.62 26.25-58.62 58.62s26.25 58.62 58.62 58.62c24.43 0 45.35-14.97 54.1-36.23h-54.1v-40.84h100.7c1.5 8.21 2.3 16.72 2.3 25.41 0 29.98-12.78 56.95-33.5 76.78l-3.21-2.78z"/>
                  </svg>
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
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#FC3C4420" }}>
                  {/* Apple Music logo - music note */}
                  <svg className="h-6 w-6" viewBox="0 0 256 256">
                    <defs>
                      <linearGradient id="am-grad" x1="50%" y1="0%" x2="50%" y2="100%">
                        <stop offset="0%" stopColor="#FA233B"/>
                        <stop offset="100%" stopColor="#FB5C74"/>
                      </linearGradient>
                    </defs>
                    <rect width="256" height="256" rx="56" fill="url(#am-grad)"/>
                    <path fill="#fff" d="M173.5 43.5c0-3.6-2.5-6.6-6-7.4L102 22.3c-4.7-1.1-9.2 2.3-9.2 7.1v131.8c-6.7-4.5-15.3-7.2-24.8-7.2-22.1 0-40 14.3-40 32s17.9 32 40 32 40-14.3 40-32V85.7l52.5 11v55.5c-6.7-4.5-15.3-7.2-24.8-7.2-22.1 0-40 14.3-40 32s17.9 32 40 32 40-14.3 40-32V43.5z"/>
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
                  {/* Deezer logo - equalizer bars */}
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path fill="#A238FF" d="M16.667 0h6v3.167h-6V0zm0 4.333h6V7.5h-6V4.333zm0 4.334h6v3.166h-6V8.667zm0 4.333h6V16.167h-6V13zm0 4.333h6V20.5h-6v-3.167zM8.333 8.667h6v3.166h-6V8.667zm0 4.333h6V16.167h-6V13zm0 4.333h6V20.5h-6v-3.167zM0 13h6v3.167H0V13zm0 4.333h6V20.5H0v-3.167zM0 21.667h6v2.166H0v-2.166zm8.333 0h6v2.166h-6v-2.166zm8.334 0h6v2.166h-6v-2.166z"/>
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
                  {/* MusicBrainz logo - stylized disc */}
                  <svg className="h-6 w-6" viewBox="0 0 256 256">
                    <path fill="#BA478F" d="M128 0C57.3 0 0 57.3 0 128s57.3 128 128 128 128-57.3 128-128S198.7 0 128 0zm0 236c-59.6 0-108-48.4-108-108S68.4 20 128 20s108 48.4 108 108-48.4 108-108 108z"/>
                    <path fill="#BA478F" d="M128 60c-37.5 0-68 30.5-68 68s30.5 68 68 68 68-30.5 68-68-30.5-68-68-68zm0 116c-26.5 0-48-21.5-48-48s21.5-48 48-48 48 21.5 48 48-21.5 48-48 48z"/>
                    <circle fill="#BA478F" cx="128" cy="128" r="20"/>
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
