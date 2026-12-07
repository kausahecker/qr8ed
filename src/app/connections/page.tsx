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
                  <svg className="h-5 w-5 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25A2.25 2.25 0 015.25 3h13.5A2.25 2.25 0 0121 5.25z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">qr8ed for Windows</p>
                  <p className="text-xs text-muted">Desktop app with built-in scrobbler</p>
                </div>
              </div>
              <span className="rounded-lg border border-accent/30 px-3 py-1.5 text-xs font-medium text-accent transition-colors group-hover:bg-accent/10">
                Download
              </span>
            </div>
            <p className="text-xs text-muted">
              Get the full qr8ed experience as a desktop app. Auto-detects what you&apos;re playing and scrobbles automatically — just sign in.
            </p>
          </a>
        </div>
      </div>
    </AppShell>
  );
}
