"use client";

import { useSyncExternalStore } from "react";

export interface MediaSSEState {
  track: string | null;
  artist: string | null;
  release: string | null;
  image: string | null;
  playbackStatus: string;
  position: number;
  duration: number;
  volume: number | null;
  controls: Record<string, boolean> | null;
  app: string | null;
  audioDevice: string | null;
  ts: number;
}

type Listener = () => void;

let state: MediaSSEState | null = null;
let listeners = new Set<Listener>();
let refCount = 0;
let pollTimer: ReturnType<typeof setTimeout> | null = null;

function notify() {
  for (const l of listeners) l();
}

async function poll() {
  try {
    const res = await fetch("/api/media-status");
    if (!res.ok) return;
    const data = await res.json();
    const next = data.state as MediaSSEState | null;
    if (!next) {
      if (state !== null) {
        state = null;
        notify();
      }
      return;
    }
    if (state && state.ts === next.ts && state.playbackStatus === next.playbackStatus) return;
    state = next;
    notify();
  } catch {}
}

function schedulePoll() {
  if (refCount === 0) return;
  const delay = state?.playbackStatus === "playing" ? 3000 : 10000;
  pollTimer = setTimeout(async () => {
    await poll();
    schedulePoll();
  }, delay);
}

function startPolling() {
  if (typeof window === "undefined") return;
  if ((window as unknown as { deviceConnector?: unknown }).deviceConnector) return;
  if (navigator.userAgent.includes("qr8ed/android")) return;

  poll().then(schedulePoll);
}

function stopPolling() {
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  refCount++;
  if (refCount === 1 && !pollTimer) {
    startPolling();
  }
  return () => {
    listeners.delete(listener);
    refCount--;
    if (refCount === 0) {
      stopPolling();
    }
  };
}

function getSnapshot(): MediaSSEState | null {
  return state;
}

function getServerSnapshot(): MediaSSEState | null {
  return null;
}

export function useMediaSSE(): MediaSSEState | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
