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
  const [selectedOs, setSelectedOs] = useState<OsId | null>(null);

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
                1. Select browser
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

            {/* OS picker */}
            <div className="mb-3">
              <p className="text-[11px] font-medium text-muted-foreground mb-1.5 text-left">
                2. Select operating system
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {OPERATING_SYSTEMS.map((os) => (
                  <button
                    key={os.id}
                    onClick={() => setSelectedOs(os.id)}
                    className={`flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] transition-all ${
                      selectedOs === os.id
                        ? "ring-2 ring-accent bg-accent/10 font-semibold"
                        : "ring-1 ring-border hover:ring-accent/50"
                    }`}
                  >
                    <svg className="h-5 w-5 text-[#0078D4]" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M0 3.449L9.75 2.1v9.451H0m10.949-9.602L24 0v11.4H10.949M0 12.6h9.75v9.451L0 20.699M10.949 12.6H24V24l-12.9-1.801" />
                    </svg>
                    {os.name}
                  </button>
                ))}
                {/* Placeholder for future OS support */}
                <div className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] ring-1 ring-border opacity-40 cursor-not-allowed">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M22 17.607c-.786 2.28-3.139 6.317-5.563 6.361-1.608.031-2.125-.953-3.963-.953-1.837 0-2.412.923-3.932.983-2.572.099-6.542-5.827-6.542-10.995 0-4.747 3.308-7.1 6.198-7.143 1.55-.028 3.014 1.045 3.959 1.045.949 0 2.727-1.29 4.596-1.101.782.033 2.979.316 4.389 2.377-3.741 2.442-3.158 7.549.858 9.426zm-5.222-17.607c-2.826.114-5.132 3.079-4.81 5.531 2.612.203 5.118-2.725 4.81-5.531z" />
                  </svg>
                  macOS
                </div>
                <div className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] ring-1 ring-border opacity-40 cursor-not-allowed">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12.504 0c-.155 0-.311.001-.466.004-3.934.078-7.388 2.804-8.722 6.19-.453 1.149-.693 2.407-.751 3.713-.058 1.302.062 2.65.37 3.916.63 2.587 1.912 4.868 3.597 6.645 1.339 1.413 2.886 2.509 4.5 3.168.236.096.478.182.722.258.248-.078.49-.163.722-.258 1.614-.659 3.161-1.755 4.5-3.168 1.685-1.777 2.967-4.058 3.597-6.645.308-1.267.428-2.614.37-3.916-.058-1.306-.298-2.564-.751-3.713C18.886 2.808 15.432.082 11.498.004 11.343.001 11.187 0 11.032 0h1.472zM12 5.424c1.747 0 3.332.577 4.602 1.544l-1.885 1.885A4.308 4.308 0 0 0 12 7.792a4.308 4.308 0 0 0-2.717 1.061L7.398 6.968A6.907 6.907 0 0 1 12 5.424zM7.636 8.73l1.879 1.879a4.279 4.279 0 0 0-.672 2.308c0 .857.252 1.654.683 2.325l-1.883 1.883A6.882 6.882 0 0 1 5.76 12.917c0-1.59.541-3.054 1.445-4.218l.431.031zm8.728 0l.431-.031A6.882 6.882 0 0 1 18.24 12.917c0 1.59-.541 3.054-1.445 4.218l-1.883-1.883a4.279 4.279 0 0 0 .683-2.325c0-.865-.258-1.669-.699-2.342l1.906-1.886.062.031zm-4.364 1.4a2.634 2.634 0 1 1 0 5.268 2.634 2.634 0 0 1 0-5.268zm0 7.068a4.308 4.308 0 0 0 2.717-1.061l1.885 1.885A6.907 6.907 0 0 1 12 19.566a6.907 6.907 0 0 1-4.602-1.544l1.885-1.885A4.308 4.308 0 0 0 12 17.198z" />
                  </svg>
                  Linux
                </div>
              </div>
            </div>

            {/* Download button */}
            {canDownload ? (
              <a
                href={downloadUrl!}
                className="flex items-center justify-center gap-2 w-full rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:opacity-90 active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                Download for {BROWSERS.find((b) => b.id === selectedBrowser)?.name} · {OPERATING_SYSTEMS.find((o) => o.id === selectedOs)?.name}
              </a>
            ) : (
              <div className="flex items-center justify-center gap-2 w-full rounded-xl bg-muted px-5 py-2.5 text-sm font-semibold text-muted-foreground cursor-not-allowed">
                <Download className="h-4 w-4" />
                Select browser &amp; OS to download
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
