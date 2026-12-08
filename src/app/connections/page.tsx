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
        </div>
      </div>
    </AppShell>
  );
}
