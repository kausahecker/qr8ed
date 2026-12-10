"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Check, ArrowLeft } from "lucide-react";

const RELEASE_URL = "https://github.com/kausahecker/qr8ed/releases/download/v1.0.0";

function WindowsIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M0 3.449L9.75 2.1v9.451H0m10.949-9.602L24 0v11.4H10.949M0 12.6h9.75v9.451L0 20.699M10.949 12.6H24V24l-12.9-1.801" />
    </svg>
  );
}

export default function DownloadPage() {
  const [desktopOs, setDesktopOs] = useState<"windows" | null>(null);

  const canDownloadDesktop = !!desktopOs;

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-6">
      <div className="w-full max-w-xl space-y-4 text-center">
        <div className="space-y-1">
          <div className="flex justify-center mb-2">
            <img src="/icon.svg" alt="qr8ed" className="h-12 w-12 rounded-xl" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Downloads</h1>
          <p className="text-muted-foreground text-sm max-w-sm mx-auto">
            Get qr8ed on your desktop.
          </p>
        </div>

        {/* Desktop App */}
        <div className="mx-auto max-w-md">
          <div className="rounded-2xl ring-1 ring-border bg-surface p-4">
            <h3 className="text-sm font-semibold mb-1 text-left">Desktop App</h3>
            <p className="text-[11px] text-muted-foreground mb-3 text-left">
              Activity tracking, system tray, auto-scrobbling
            </p>

            <div className="mb-3">
              <p className="text-[11px] font-medium text-muted-foreground mb-1.5 text-left">
                Select operating system
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  onClick={() => setDesktopOs("windows")}
                  className={`flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] transition-all ${
                    desktopOs === "windows"
                      ? "ring-2 ring-accent bg-accent/10 font-semibold"
                      : "ring-1 ring-border hover:ring-accent/50"
                  }`}
                >
                  <WindowsIcon className="h-5 w-5 text-[#0078D4]" />
                  Windows
                </button>
              </div>
            </div>

            {canDownloadDesktop ? (
              <a
                href={`${RELEASE_URL}/qr8ed-device-connector-setup.exe`}
                className="flex items-center justify-center gap-2 w-full rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:opacity-90 active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                Download for Windows
              </a>
            ) : (
              <div className="flex items-center justify-center gap-2 w-full rounded-xl bg-muted px-5 py-2.5 text-sm font-semibold text-muted-foreground cursor-not-allowed">
                <Download className="h-4 w-4" />
                Select OS to download
              </div>
            )}
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              v1.0.0 &middot; 78 MB &middot; Windows 10+
            </p>
          </div>
        </div>

        {/* Features */}
        <div className="mx-auto max-w-md">
          <div className="rounded-2xl ring-1 ring-border bg-surface p-4 text-left">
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
