"use client";

import Link from "next/link";

const RELEASE_URL = "https://github.com/kausahecker/qr8ed/releases/download/v1.0.0";

export default function DownloadPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-2xl space-y-10 text-center">
        <div className="space-y-3">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Device Connector
          </h1>
          <p className="text-muted text-sm sm:text-base max-w-md mx-auto">
            The full qr8ed experience as a desktop app — with built-in
            activity tracking that detects what you&apos;re playing automatically.
          </p>
        </div>

        <div className="mx-auto max-w-lg">
          <div className="rounded-xl border border-border bg-surface p-6">
            <div className="flex items-center gap-3 mb-4">
              <svg className="h-8 w-8 text-[#0078D4]" viewBox="0 0 24 24" fill="currentColor">
                <path d="M0 3.449L9.75 2.1v9.451H0m10.949-9.602L24 0v11.4H10.949M0 12.6h9.75v9.451L0 20.699M10.949 12.6H24V24l-12.9-1.801" />
              </svg>
              <div className="text-left">
                <h3 className="text-base font-semibold">Windows</h3>
                <p className="text-xs text-muted">Windows 10 or later</p>
              </div>
            </div>
            <a
              href={`${RELEASE_URL}/qr8ed-device-connector-setup.exe`}
              className="flex items-center justify-center gap-3 w-full rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 active:scale-[0.98]"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
              </svg>
              Download .exe Installer
            </a>
            <p className="mt-2 text-xs text-muted">
              v1.0.0 &middot; 78 MB &middot; One-click installer
            </p>
          </div>
        </div>

        <div className="mx-auto max-w-lg space-y-6 text-left">
          <div className="rounded-xl border border-border bg-surface p-5">
            <h3 className="text-sm font-semibold mb-3">What you get</h3>
            <ul className="space-y-3">
              <li className="flex items-start gap-3">
                <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/10">
                  <svg className="h-3 w-3 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">Everything from the web app</p>
                  <p className="text-xs text-muted">Library, discover, playlists, friends — all of it</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/10">
                  <svg className="h-3 w-3 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">Auto-tracking</p>
                  <p className="text-xs text-muted">Detects music from Spotify, YouTube, VLC — anything playing on your PC</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/10">
                  <svg className="h-3 w-3 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">No API keys needed</p>
                  <p className="text-xs text-muted">Just sign in with Google — same as the website</p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/10">
                  <svg className="h-3 w-3 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">System tray</p>
                  <p className="text-xs text-muted">Runs quietly in the background — shows what&apos;s playing in the tray</p>
                </div>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-border bg-surface p-5">
            <h3 className="text-sm font-semibold mb-2">How it works</h3>
            <ol className="space-y-2 text-sm text-muted list-decimal list-inside">
              <li>Download and install the app</li>
              <li>Sign in with your Google account</li>
              <li>Play music on any app — it tracks automatically</li>
            </ol>
          </div>
        </div>

        <div className="pt-4">
          <Link
            href="/"
            className="text-sm text-muted hover:text-foreground transition-colors"
          >
            &larr; Back to qr8ed
          </Link>
        </div>
      </div>
    </div>
  );
}
