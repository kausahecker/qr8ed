"use client";

import AppShell from "@/components/app-shell";

export default function ConnectionsPage() {
  return (
    <AppShell>
      <div className="p-4 sm:p-6">
        <h2 className="text-lg font-semibold mb-6">Connections</h2>
        <div className="flex flex-col gap-4 max-w-lg">
          <a
            href="/download"
            className="group rounded-xl border border-border bg-surface p-4 transition-colors hover:border-accent/40"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none">
                    <path d="M0 0h11.377v11.372H0zm12.623 0H24v11.372H12.623zM0 12.623h11.377V24H0zm12.623 0H24V24H12.623z" fill="#0078D4" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">qr8ed for Windows</p>
                  <p className="text-xs text-muted">Desktop app with activity tracking</p>
                </div>
              </div>
              <span className="rounded-lg border border-accent/30 px-3 py-1.5 text-xs font-medium text-accent transition-colors group-hover:bg-accent/10">
                Download
              </span>
            </div>
            <p className="text-xs text-muted">
              Get the full qr8ed experience as a desktop app. Auto-detects what you&apos;re playing and tracks it automatically — just sign in.
            </p>
          </a>
        </div>
      </div>
    </AppShell>
  );
}
