"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Check, ArrowLeft, Monitor } from "lucide-react";

const RELEASE_URL = "https://github.com/kausahecker/qr8ed/releases/download/v1.0.0";

const BROWSERS = [
  { id: "chrome", name: "Chrome", icon: "/icons/chrome.svg" },
  { id: "edge", name: "Edge", icon: "/icons/edge.svg" },
  { id: "brave", name: "Brave", icon: "/icons/brave.svg" },
  { id: "opera", name: "Opera", icon: "/icons/opera.svg" },
] as const;

const OPERATING_SYSTEMS = [
  { id: "windows", name: "Windows", icon: "windows", minVersion: "Windows 10+" },
] as const;

type BrowserId = typeof BROWSERS[number]["id"];
type OsId = typeof OPERATING_SYSTEMS[number]["id"];

export default function DownloadPage() {
  const [selectedBrowser, setSelectedBrowser] = useState<BrowserId | null>(null);
  const [selectedOs, setSelectedOs] = useState<OsId | null>("windows");

  const canDownload = selectedBrowser && selectedOs;
  const downloadUrl = canDownload
    ? `/api/download/extension?browser=${selectedBrowser}&os=${selectedOs}`
    : null;

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-6">
      <div className="w-full max-w-xl space-y-4 text-center">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Downloads</h1>
          <p className="text-muted-foreground text-sm max-w-sm mx-auto">
            Get qr8ed on your desktop or browser.
          </p>
        </div>

        {/* Desktop App */}
        <div className="mx-auto max-w-md">
          <div className="rounded-2xl ring-1 ring-border bg-surface p-4">
            <div className="flex items-center gap-3 mb-3">
              <Monitor className="h-7 w-7 text-[#0078D4]" />
              <div className="text-left">
                <h3 className="text-sm font-semibold">Desktop App</h3>
                <p className="text-[11px] text-muted-foreground">
                  Activity tracking, system tray, auto-scrobbling
                </p>
              </div>
            </div>
            <a
              href={`${RELEASE_URL}/qr8ed-device-connector-setup.exe`}
              className="flex items-center justify-center gap-2 w-full rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:opacity-90 active:scale-[0.98]"
            >
              <Download className="h-4 w-4" />
              Download for Windows
            </a>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              v1.0.0 &middot; 78 MB &middot; Windows 10+
            </p>
          </div>
        </div>

        {/* Browser Extension */}
        <div className="mx-auto max-w-md">
          <div className="rounded-2xl ring-1 ring-border bg-surface p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="flex gap-1.5">
                {BROWSERS.map((b) => (
                  <img key={b.id} src={b.icon} alt={b.name} className="h-6 w-6" />
                ))}
              </div>
              <div className="text-left">
                <h3 className="text-sm font-semibold">Browser Extension</h3>
                <p className="text-[11px] text-muted-foreground">
                  Vinyl overlay, live lyrics, one-click playlists
                </p>
              </div>
            </div>

            {/* Browser picker */}
            <div className="mb-3">
              <p className="text-[11px] font-medium text-muted-foreground mb-1.5 text-left">
                Select your browser
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {BROWSERS.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setSelectedBrowser(b.id)}
                    className={`flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] transition-all ${
                      selectedBrowser === b.id
                        ? "ring-2 ring-accent bg-accent/10 font-semibold"
                        : "ring-1 ring-border hover:ring-accent/50"
                    }`}
                  >
                    <img src={b.icon} alt={b.name} className="h-5 w-5" />
                    {b.name}
                  </button>
                ))}
              </div>
            </div>


            {/* Download button */}
            {canDownload ? (
              <a
                href={downloadUrl!}
                className="flex items-center justify-center gap-2 w-full rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:opacity-90 active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                Download for Windows
              </a>
            ) : (
              <div className="flex items-center justify-center gap-2 w-full rounded-xl bg-muted px-5 py-2.5 text-sm font-semibold text-muted-foreground cursor-not-allowed">
                <Download className="h-4 w-4" />
                Select a browser to download
              </div>
            )}
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              v1.1.0 &middot; One-click installer &middot; No store needed
            </p>
          </div>
        </div>

        {/* Features grid */}
        <div className="mx-auto max-w-md grid grid-cols-2 gap-3 text-left">
          <div className="rounded-2xl ring-1 ring-border bg-surface p-4">
            <h3 className="text-xs font-semibold mb-2.5">Desktop app</h3>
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
            <h3 className="text-xs font-semibold mb-2.5">Browser extension</h3>
            <ul className="space-y-2">
              {[
                { title: "Vinyl overlay", desc: "Now-playing widget with BPM & key" },
                { title: "Live synced lyrics", desc: "Real-time lyrics with Genius annotations" },
                { title: "One-click playlists", desc: "Add tracks without leaving the page" },
                { title: "Side panel", desc: "Full qr8ed experience in your browser" },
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
