"use client";

import { useState } from "react";
import AppShell, { SpotifyIcon } from "@/components/app-shell";

export default function ConnectionsPage() {
  const [unlinking, setUnlinking] = useState(false);

  return (
    <AppShell>
      {({ spotify }) => (
        <div className="p-4 sm:p-6">
          <h2 className="text-lg font-semibold mb-6">Connections</h2>
          <div className="flex flex-col gap-4 max-w-lg">
            <div className="flex items-center justify-between rounded-xl border border-border bg-surface p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1DB954]/10">
                  <SpotifyIcon className="h-5 w-5 text-[#1DB954]" />
                </div>
                <div>
                  <p className="text-sm font-medium">Spotify</p>
                  <p className="text-xs text-muted">Connected as <strong className="text-foreground">{spotify.display_name}</strong></p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href="/api/spotify/link"
                  className="rounded-lg border border-[#1DB954]/30 px-3 py-1.5 text-xs font-medium text-[#1DB954] transition-colors hover:bg-[#1DB954]/10"
                >
                  Reconnect
                </a>
                <button
                  onClick={() => {
                    setUnlinking(true);
                    fetch("/api/spotify/unlink", { method: "POST" }).then(() => {
                      window.location.href = "/";
                    });
                  }}
                  disabled={unlinking}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-hover hover:text-foreground disabled:opacity-50"
                >
                  Unlink
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
