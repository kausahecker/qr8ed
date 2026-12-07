"use client";

import { useCallback, useEffect, useState } from "react";
import AppShell from "@/components/app-shell";

type ApiKeyInfo = { id: string; name: string | null; createdAt: string; hint: string };

function extractUserId(input: string): string | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/open\.spotify\.com\/user\/([a-zA-Z0-9._-]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9._-]{1,60}$/.test(trimmed)) return trimmed;
  return null;
}

export default function ConnectionsPage() {
  const [apiKeys, setApiKeys] = useState<ApiKeyInfo[]>([]);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const [spotifyInput, setSpotifyInput] = useState("");
  const [spotifyUsername, setSpotifyUsername] = useState<string | null>(null);
  const [spotifyLoading, setSpotifyLoading] = useState(false);
  const [spotifyError, setSpotifyError] = useState<string | null>(null);
  const [spotifyChecking, setSpotifyChecking] = useState(true);

  const fetchKeys = useCallback(() => {
    fetch("/api/scrobble/key")
      .then((r) => r.json())
      .then((d) => setApiKeys(d.keys ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchKeys();
    fetch("/api/spotify/username")
      .then((r) => r.json())
      .then((d) => {
        if (d.spotifyUsername) {
          setSpotifyUsername(d.spotifyUsername);
          setSpotifyInput(d.spotifyUsername);
        }
      })
      .catch(() => {})
      .finally(() => setSpotifyChecking(false));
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

  const handleLinkSpotify = async () => {
    setSpotifyError(null);
    const userId = extractUserId(spotifyInput);
    if (!userId) {
      setSpotifyError("Enter a Spotify username or profile URL");
      return;
    }
    setSpotifyLoading(true);
    try {
      const res = await fetch(`/api/spotify/users/${encodeURIComponent(userId)}/playlists`);
      if (!res.ok) {
        setSpotifyError("Could not find that user. Check the username.");
        return;
      }
      await fetch("/api/spotify/username", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spotifyUsername: userId }),
      });
      setSpotifyUsername(userId);
    } catch {
      setSpotifyError("Something went wrong. Try again.");
    } finally {
      setSpotifyLoading(false);
    }
  };

  const handleUnlinkSpotify = async () => {
    await fetch("/api/spotify/username", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ spotifyUsername: null }),
    });
    setSpotifyUsername(null);
    setSpotifyInput("");
  };

  return (
    <AppShell>
      <div className="p-4 sm:p-6">
        <h2 className="text-lg font-semibold mb-6">Connections</h2>
        <div className="flex flex-col gap-4 max-w-lg">
          {/* Spotify account card */}
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1DB954]/10">
                  <svg className="h-5 w-5 text-[#1DB954]" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium">Spotify</p>
                  <p className="text-xs text-muted">
                    {spotifyUsername ? "Your public playlists will appear in Library" : "Link your account to import playlists"}
                  </p>
                </div>
              </div>
              {spotifyUsername && (
                <button
                  onClick={handleUnlinkSpotify}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
                >
                  Unlink
                </button>
              )}
            </div>

            {!spotifyChecking && !spotifyUsername && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Spotify username or profile URL"
                  value={spotifyInput}
                  onChange={(e) => { setSpotifyInput(e.target.value); setSpotifyError(null); }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleLinkSpotify(); }}
                  className="flex-1 rounded-lg border border-border bg-background py-2 px-3 text-sm text-foreground placeholder:text-muted outline-none transition-colors focus:border-[#1DB954]"
                />
                <button
                  onClick={handleLinkSpotify}
                  disabled={spotifyLoading || !spotifyInput.trim()}
                  className="shrink-0 rounded-lg bg-[#1DB954] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {spotifyLoading ? "Linking..." : "Link"}
                </button>
              </div>
            )}

            {spotifyUsername && (
              <div className="flex items-center gap-2 rounded-lg bg-background px-3 py-2">
                <svg className="h-4 w-4 text-[#1DB954] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-sm">Linked as <span className="font-mono font-medium">{spotifyUsername}</span></span>
              </div>
            )}

            {spotifyError && <p className="mt-2 text-xs text-red-400">{spotifyError}</p>}
          </div>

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

          <p className="text-xs text-muted px-1">
            Link your Spotify to import your public playlists into your Library.
            Use the scrobbler to share what you&apos;re listening to with friends.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
