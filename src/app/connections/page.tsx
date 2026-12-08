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
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
                    <path d="M0 0h11.377v11.372H0zm12.623 0H24v11.372H12.623zM0 12.623h11.377V24H0zm12.623 0H24V24H12.623z" fill="#0078D4" />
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

          {/* Genius */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#FFFF6420" }}>
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
                    <path d="M12.3 2C6.6 2 2 6.6 2 12.3c0 5.7 4.6 10.3 10.3 10.3 1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.3-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4c3.1 0 5.7-2.5 5.7-5.7C23.4 5.8 18.4 2 12.3 2zM6.8 12.3c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.4-5.1c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm5.7 0c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.4 5.1c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z" fill="#FFFF64"/>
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

          {/* iTunes / Apple Music */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: "#FC3C4420" }}>
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
                    <path d="M23 5.5V20c0 1.1-.9 2-2 2h-2c-1.1 0-2-.9-2-2s.9-2 2-2h1V8.3l-9 2.6V19c0 1.1-.9 2-2 2H7c-1.1 0-2-.9-2-2s.9-2 2-2h1V9.5l13-3.7V5.5h2z" fill="#FC3C44"/>
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">Apple Music / iTunes</p>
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
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
                    <rect x="1" y="18" width="4" height="4" rx="0.5" fill="#A238FF"/>
                    <rect x="1" y="13" width="4" height="4" rx="0.5" fill="#A238FF" opacity="0.7"/>
                    <rect x="7" y="18" width="4" height="4" rx="0.5" fill="#A238FF"/>
                    <rect x="7" y="13" width="4" height="4" rx="0.5" fill="#A238FF" opacity="0.7"/>
                    <rect x="7" y="8" width="4" height="4" rx="0.5" fill="#A238FF" opacity="0.5"/>
                    <rect x="13" y="18" width="4" height="4" rx="0.5" fill="#A238FF"/>
                    <rect x="13" y="13" width="4" height="4" rx="0.5" fill="#A238FF" opacity="0.7"/>
                    <rect x="13" y="8" width="4" height="4" rx="0.5" fill="#A238FF" opacity="0.5"/>
                    <rect x="13" y="3" width="4" height="4" rx="0.5" fill="#A238FF" opacity="0.3"/>
                    <rect x="19" y="18" width="4" height="4" rx="0.5" fill="#A238FF"/>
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
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="#BA478F" strokeWidth="2" fill="none"/>
                    <circle cx="12" cy="12" r="4" fill="#BA478F"/>
                    <path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="#BA478F" strokeWidth="1.5"/>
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
