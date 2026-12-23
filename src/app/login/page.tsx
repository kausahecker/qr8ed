"use client";

import { signIn } from "next-auth/react";
import { useEffect, useState, useCallback } from "react";

function isMobileApp() {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent;
  return ua.includes("qr8ed") || (ua.includes("wv") && ua.includes("Android"));
}

export default function LoginPage() {
  const [mobile, setMobile] = useState(false);
  const [code, setCode] = useState("");
  const [loginId, setLoginId] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "approved" | "expired" | "error">("loading");

  useEffect(() => {
    setMobile(isMobileApp());
  }, []);

  const startMobileLogin = useCallback(async () => {
    setStatus("loading");
    try {
      const res = await fetch("/api/auth/mobile-code", { method: "POST" });
      const data = await res.json();
      if (data.code && data.id) {
        setCode(data.code);
        setLoginId(data.id);
        setStatus("ready");
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (!mobile) return;
    startMobileLogin();
  }, [mobile, startMobileLogin]);

  useEffect(() => {
    if (!mobile || !loginId || status !== "ready") return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/auth/mobile-code?id=${loginId}`);
        const data = await res.json();

        if (data.status === "approved" && data.token) {
          setStatus("approved");
          clearInterval(interval);
          document.cookie = `next-auth.session-token=${data.token}; path=/; max-age=${30 * 24 * 60 * 60}; samesite=lax`;
          document.cookie = `__Secure-next-auth.session-token=${data.token}; path=/; max-age=${30 * 24 * 60 * 60}; samesite=lax; secure`;
          window.location.href = "/";
        } else if (data.status === "expired") {
          setStatus("expired");
          clearInterval(interval);
        }
      } catch {}
    }, 2000);

    return () => clearInterval(interval);
  }, [mobile, loginId, status]);

  if (mobile) {
    return (
      <div className="relative flex flex-1 items-center justify-center px-4 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-[500px] w-[500px] rounded-full bg-accent/[0.07] blur-[120px]" />
        </div>

        <div className="relative w-full max-w-sm space-y-10 text-center">
          <div className="space-y-3">
            <div className="flex justify-center mb-2">
              <img src="/icon.svg" alt="" className="h-16 w-16 rounded-2xl" />
            </div>
            <h1 className="text-5xl font-black tracking-tighter sm:text-6xl">
              qr8ed
            </h1>
            <p className="text-sm tracking-[0.2em] uppercase text-muted">
              music intelligence
            </p>
          </div>

          {status === "loading" && (
            <div className="space-y-4">
              <div className="h-20 flex items-center justify-center">
                <div className="h-8 w-8 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
              </div>
              <p className="text-sm text-muted">Generating login code...</p>
            </div>
          )}

          {status === "ready" && (
            <div className="space-y-6">
              <div className="space-y-2">
                <p className="text-sm text-muted">Your sign-in code</p>
                <div className="text-4xl font-mono font-bold tracking-[0.4em] text-white py-4 px-6 rounded-2xl bg-surface ring-1 ring-white/10">
                  {code.slice(0, 3)}<span className="text-muted/40 mx-1">-</span>{code.slice(3)}
                </div>
              </div>

              <div className="space-y-3 text-sm text-muted">
                <p>On your computer, go to:</p>
                <p className="font-mono text-white/80 text-base bg-surface rounded-xl py-3 px-4 ring-1 ring-white/10">
                  qr8ed.vercel.app/approve
                </p>
                <p>and enter this code while signed in.</p>
              </div>

              <div className="flex items-center gap-2 justify-center text-xs text-muted/40">
                <div className="h-2 w-2 bg-green-400 rounded-full animate-pulse" />
                Waiting for approval...
              </div>
            </div>
          )}

          {status === "expired" && (
            <div className="space-y-4">
              <p className="text-sm text-muted">Code expired</p>
              <button
                onClick={startMobileLogin}
                className="rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-white"
              >
                Get new code
              </button>
            </div>
          )}

          {status === "approved" && (
            <div className="space-y-4">
              <div className="text-5xl">&#10003;</div>
              <p className="text-sm text-muted">Signed in! Redirecting...</p>
            </div>
          )}

          {status === "error" && (
            <div className="space-y-4">
              <p className="text-sm text-red-400">Something went wrong</p>
              <button
                onClick={startMobileLogin}
                className="rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-white"
              >
                Try again
              </button>
            </div>
          )}

          <p className="text-[11px] tracking-wide text-muted/40">
            Built for music lovers
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 items-center justify-center px-4 overflow-hidden">
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="h-[500px] w-[500px] rounded-full bg-accent/[0.07] blur-[120px]" />
      </div>

      <div className="relative w-full max-w-sm space-y-10 text-center">
        <div className="space-y-3">
          <div className="flex justify-center mb-2">
            <img src="/icon.svg" alt="" className="h-16 w-16 rounded-2xl" />
          </div>
          <h1 className="text-5xl font-black tracking-tighter sm:text-6xl">
            qr8ed
          </h1>
          <p className="text-sm tracking-[0.2em] uppercase text-muted">
            music intelligence
          </p>
        </div>

        <div className="space-y-4">
          <button
            onClick={() => signIn("google", { callbackUrl: "/" })}
            className="inline-flex w-full items-center justify-center gap-3 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-black shadow-md ring-1 ring-white/10 transition-all hover:shadow-lg hover:scale-[1.01] active:scale-[0.99] sm:text-base press"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            Sign in with Google
          </button>
        </div>

        <p className="text-[11px] tracking-wide text-muted/40">
          Built for music lovers
        </p>
      </div>
    </div>
  );
}
