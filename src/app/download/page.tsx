"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Check, ArrowLeft, Smartphone } from "lucide-react";

const RELEASE_URL = "https://github.com/kausahecker/qr8ed/releases/download/v1.2.0";

function WindowsIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M0 3.449L9.75 2.1v9.451H0m10.949-9.602L24 0v11.4H10.949M0 12.6h9.75v9.451L0 20.699M10.949 12.6H24V24l-12.9-1.801" />
    </svg>
  );
}

function AndroidIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.523 15.341a1.045 1.045 0 0 1 0-2.09 1.045 1.045 0 0 1 0 2.09m-11.046 0a1.045 1.045 0 0 1 0-2.09 1.045 1.045 0 0 1 0 2.09m11.405-6.02 2.004-3.471a.417.417 0 0 0-.152-.567.417.417 0 0 0-.567.152l-2.03 3.515A12.24 12.24 0 0 0 12 7.984a12.24 12.24 0 0 0-5.137.966L4.833 5.435a.417.417 0 0 0-.567-.152.417.417 0 0 0-.152.567l2.004 3.471C2.6 11.316.607 14.964.607 19.095h22.786c0-4.131-1.993-7.779-5.511-9.774" />
    </svg>
  );
}

export default function DownloadPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-6">
      <div className="w-full max-w-xl space-y-4 text-center">
        <div className="space-y-1">
          <div className="flex justify-center mb-2">
            <img src="/icon.svg" alt="qr8ed" className="h-12 w-12 rounded-xl" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Downloads</h1>
          <p className="text-muted-foreground text-sm max-w-sm mx-auto">
            Get qr8ed on your devices.
          </p>
        </div>

        {/* Desktop App */}
        <div className="mx-auto max-w-md">
          <div className="rounded-2xl ring-1 ring-border bg-surface p-4">
            <div className="flex items-center gap-2 mb-1">
              <WindowsIcon className="h-4 w-4 text-[#0078D4]" />
              <h3 className="text-sm font-semibold">Windows App</h3>
            </div>
            <p className="text-[11px] text-muted-foreground mb-3 text-left">
              Full qr8ed experience on your PC
            </p>

            <a
              href={`${RELEASE_URL}/qr8ed.Device.Connector.Setup.1.2.0.exe`}
              className="flex items-center justify-center gap-2 w-full rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition-all hover:opacity-90 active:opacity-90 active:scale-[0.98] press"
            >
              <Download className="h-4 w-4" />
              Download for Windows
            </a>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              v1.2.0 &middot; 86 MB &middot; Windows 10+
            </p>
          </div>
        </div>

        {/* Android App */}
        <div className="mx-auto max-w-md">
          <div className="rounded-2xl ring-1 ring-border bg-surface p-4">
            <div className="flex items-center gap-2 mb-1">
              <AndroidIcon className="h-4 w-4 text-[#3DDC84]" />
              <h3 className="text-sm font-semibold">Android App</h3>
            </div>
            <p className="text-[11px] text-muted-foreground mb-3 text-left">
              Full qr8ed experience on your phone
            </p>

            <a
              href={`${RELEASE_URL}/qr8ed-android.apk`}
              className="flex items-center justify-center gap-2 w-full rounded-xl bg-[#3DDC84] px-5 py-2.5 text-sm font-semibold text-black shadow-lg shadow-[#3DDC84]/20 transition-all hover:opacity-90 active:opacity-90 active:scale-[0.98] press"
            >
              <Download className="h-4 w-4" />
              Download APK
            </a>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              v1.0.0 &middot; 3 MB &middot; Android 7+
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
                { title: "Auto-tracking", desc: "Detects music from Spotify, YouTube, and more" },
                { title: "No API keys needed", desc: "Just sign in with Google" },
                { title: "Background playback", desc: "Keeps running when you switch apps" },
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
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground active:text-foreground transition-colors press"
        >
          <ArrowLeft className="h-3 w-3" />
          Back to qr8ed
        </Link>
      </div>
    </div>
  );
}
