"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";

export default function ApprovePage() {
  const { data: session, status } = useSession();
  const [code, setCode] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [error, setError] = useState("");

  if (status === "loading") {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-muted">Loading...</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <div className="text-center space-y-4">
          <h1 className="text-2xl font-bold">Sign in first</h1>
          <p className="text-muted text-sm">
            You need to be signed in on this device to approve the mobile login.
          </p>
          <a href="/login" className="inline-block rounded-lg bg-accent px-6 py-2.5 text-sm font-semibold text-white">
            Sign in
          </a>
        </div>
      </div>
    );
  }

  async function handleApprove() {
    if (code.length < 6) return;
    setState("loading");
    setError("");

    try {
      const res = await fetch("/api/auth/mobile-approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });

      if (res.ok) {
        setState("success");
      } else {
        const data = await res.json();
        setError(data.error || "Failed to approve");
        setState("error");
      }
    } catch {
      setError("Network error");
      setState("error");
    }
  }

  if (state === "success") {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <div className="text-center space-y-4">
          <div className="text-5xl">&#10003;</div>
          <h1 className="text-2xl font-bold">Approved!</h1>
          <p className="text-muted text-sm">
            Your phone will sign in automatically in a few seconds.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8 text-center">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">Approve Mobile Login</h1>
          <p className="text-muted text-sm">
            Enter the 6-character code shown on your phone
          </p>
        </div>

        <div className="space-y-4">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
            placeholder="XXXXXX"
            className="w-full rounded-xl bg-surface px-4 py-4 text-center text-2xl font-mono tracking-[0.5em] placeholder:tracking-[0.3em] placeholder:text-muted/30 outline-none ring-1 ring-white/10 focus:ring-accent/50"
            autoFocus
            maxLength={6}
          />

          {error && (
            <p className="text-red-400 text-sm">{error}</p>
          )}

          <button
            onClick={handleApprove}
            disabled={code.length < 6 || state === "loading"}
            className="w-full rounded-xl bg-accent px-6 py-3.5 text-sm font-semibold text-white disabled:opacity-40 transition-all hover:brightness-110 active:scale-[0.98]"
          >
            {state === "loading" ? "Approving..." : "Approve Sign In"}
          </button>
        </div>

        <p className="text-xs text-muted/40">
          Signed in as {session.user?.name || session.user?.email}
        </p>
      </div>
    </div>
  );
}
