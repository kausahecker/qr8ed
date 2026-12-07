"use client";

import { useCallback, useEffect, useState } from "react";
import AppShell from "@/components/app-shell";

type ApiKeyInfo = { id: string; name: string | null; createdAt: string; hint: string };

export default function ConnectionsPage() {
  const [apiKeys, setApiKeys] = useState<ApiKeyInfo[]>([]);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const fetchKeys = useCallback(() => {
    fetch("/api/scrobble/key")
      .then((r) => r.json())
      .then((d) => setApiKeys(d.keys ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchKeys();
  }, [fetchKeys]);

  const generateKey = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/scrobble/key", { method: "POST" });
      const data = await res.json();
      if (data.key) {
        setNewKey(data.key);
        fetchKeys();
      }
    } finally {
      setGenerating(false);
    }
  };

  const copyKey = () => {
    if (!newKey) return;
    navigator.clipboard.writeText(newKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AppShell>
      <div className="p-4 sm:p-6">
        <h2 className="text-lg font-semibold mb-6">Connections</h2>
        <div className="flex flex-col gap-4 max-w-lg">
          {/* Scrobbler API key card */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
                  <svg className="h-5 w-5 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 0 1 3 3m3 0a6 6 0 0 1-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1 1 21.75 8.25Z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">Scrobbler API Key</p>
                  <p className="text-xs text-muted">For the desktop scrobbler app</p>
                </div>
              </div>
              <button
                onClick={generateKey}
                disabled={generating}
                className="rounded-lg border border-accent/30 px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/10 disabled:opacity-50"
              >
                {generating ? "Generating..." : "Generate Key"}
              </button>
            </div>

            {newKey && (
              <div className="mt-3 rounded-lg bg-background p-3">
                <p className="text-xs text-muted mb-1.5">Copy this key now — it won&apos;t be shown again</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 rounded bg-surface px-2 py-1.5 text-xs font-mono text-foreground break-all select-all">
                    {newKey}
                  </code>
                  <button
                    onClick={copyKey}
                    className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
                  >
                    {copied ? "Copied!" : "Copy"}
                  </button>
                </div>
              </div>
            )}

            {apiKeys.length > 0 && (
              <div className="mt-3 space-y-2">
                {apiKeys.map((k) => (
                  <div key={k.id} className="flex items-center justify-between rounded-lg bg-background px-3 py-2">
                    <span className="text-xs font-mono text-muted">{k.hint}</span>
                    <span className="text-xs text-muted">{new Date(k.createdAt).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Device Connector card */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
                  <svg className="h-5 w-5 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25A2.25 2.25 0 015.25 3h13.5A2.25 2.25 0 0121 5.25z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">Device Connector</p>
                  <p className="text-xs text-muted">Desktop app with built-in scrobbler</p>
                </div>
              </div>
              <a
                href="/download"
                className="rounded-lg border border-accent/30 px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/10"
              >
                Download
              </a>
            </div>
            <p className="text-xs text-muted">
              Get the full qr8ed experience as a desktop app. Auto-detects what you&apos;re playing — no API key needed, just sign in.
            </p>
          </div>

          <p className="text-xs text-muted px-1">
            The Device Connector is the recommended way to scrobble. API keys are for custom integrations.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
