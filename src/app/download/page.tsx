"use client";

import Link from "next/link";
import { Download, Check, ArrowLeft } from "lucide-react";

const RELEASE_URL = "https://github.com/kausahecker/qr8ed/releases/download/v1.0.0";
const EXTENSION_URL = "https://github.com/kausahecker/qr8ed/tree/main/extension";

export default function DownloadPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-6">
      <div className="w-full max-w-xl space-y-4 text-center">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">
            Device Connector
          </h1>
          <p className="text-muted-foreground text-sm max-w-sm mx-auto">
            Desktop app with built-in activity tracking — detects what you&apos;re playing automatically.
          </p>
        </div>

        <div className="mx-auto max-w-md">
          <div className="rounded-2xl ring-1 ring-border bg-surface p-4">
            <div className="flex items-center gap-3 mb-3">
              <svg className="h-7 w-7 text-[#0078D4]" viewBox="0 0 24 24" fill="currentColor">
                <path d="M0 3.449L9.75 2.1v9.451H0m10.949-9.602L24 0v11.4H10.949M0 12.6h9.75v9.451L0 20.699M10.949 12.6H24V24l-12.9-1.801" />
              </svg>
              <div className="text-left">
                <h3 className="text-sm font-semibold">Windows</h3>
                <p className="text-[11px] text-muted-foreground">Windows 10 or later</p>
              </div>
            </div>
            <a
              href={`${RELEASE_URL}/qr8ed-device-connector-setup.exe`}
              className="flex items-center justify-center gap-2 w-full rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:opacity-90 active:scale-[0.98]"
            >
              <Download className="h-4 w-4" />
              Download .exe Installer
            </a>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              v1.0.0 &middot; 78 MB &middot; One-click installer
            </p>
          </div>
        </div>

        <div className="mx-auto max-w-md">
          <div className="rounded-2xl ring-1 ring-border bg-surface p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="flex gap-1.5">
                <svg className="h-6 w-6" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="#4285F4" strokeWidth="1.5"/><path d="M12 2a10 10 0 0 1 8.66 5h-7.07" fill="none" stroke="#EA4335" strokeWidth="1.5"/><path d="M3.34 7h7.07L6.2 14.93" fill="none" stroke="#FBBC05" strokeWidth="1.5"/><path d="M6.2 14.93 12 22a10 10 0 0 1-8.66-15" fill="none" stroke="#34A853" strokeWidth="1.5"/><circle cx="12" cy="12" r="4" fill="#4285F4"/></svg>
                <svg className="h-6 w-6" viewBox="0 0 24 24"><path d="M20.25 3H3.75A.75.75 0 003 3.75v16.5c0 .414.336.75.75.75h16.5a.75.75 0 00.75-.75V3.75a.75.75 0 00-.75-.75z" fill="#0078D7"/><path d="M10.5 10.5H3V3h7.5v7.5zM21 10.5h-7.5V3H21v7.5zM10.5 21H3v-7.5h7.5V21zM21 21h-7.5v-7.5H21V21z" fill="#fff"/></svg>
                <svg className="h-6 w-6" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" fill="#FB542B"/><path d="M12 2C6.48 2 2 6.48 2 12h10V2z" fill="#FF6640"/></svg>
                <svg className="h-6 w-6" viewBox="0 0 24 24"><path d="M12 2L2 22h20L12 2z" fill="none" stroke="#FF1B2D" strokeWidth="1.5" strokeLinejoin="round"/></svg>
              </div>
              <div className="text-left">
                <h3 className="text-sm font-semibold">Browser Extension</h3>
                <p className="text-[11px] text-muted-foreground">Chrome, Edge, Brave &amp; Opera</p>
              </div>
            </div>
            <a
              href={EXTENSION_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:opacity-90 active:scale-[0.98]"
            >
              <Download className="h-4 w-4" />
              Download Extension
            </a>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              v1.0.0 &middot; Side panel &middot; Auto-scrobbling
            </p>
          </div>
        </div>

        <div className="mx-auto max-w-md grid grid-cols-2 gap-3 text-left">
          <div className="rounded-2xl ring-1 ring-border bg-surface p-4">
            <h3 className="text-xs font-semibold mb-2.5">What you get</h3>
            <ul className="space-y-2">
              {[
                { title: "Everything from the web app", desc: "Library, discover, playlists, friends" },
                { title: "Auto-tracking", desc: "Spotify, YouTube, VLC — anything on your PC" },
                { title: "No API keys needed", desc: "Just sign in with Google" },
                { title: "System tray", desc: "Runs quietly in the background" },
              ].map((item) => (
                <li key={item.title} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3 w-3 shrink-0 text-accent" />
                  <div>
                    <p className="text-xs font-medium leading-tight">{item.title}</p>
                    <p className="text-[11px] text-muted-foreground leading-tight">{item.desc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl ring-1 ring-border bg-surface p-4">
            <h3 className="text-xs font-semibold mb-2.5">How it works</h3>
            <ol className="space-y-2">
              {[
                "Download and install the app",
                "Sign in with your Google account",
                "Play music on any app — it tracks automatically",
              ].map((step, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/10 text-[11px] font-bold text-accent">
                    {i + 1}
                  </span>
                  <span className="mt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3 w-3" />
          Back to qr8ed
        </Link>
      </div>
    </div>
  );
}
