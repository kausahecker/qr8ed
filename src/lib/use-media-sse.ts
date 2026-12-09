"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

export interface MediaSSEState {
  track: string | null;
  artist: string | null;
  album: string | null;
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
let es: EventSource | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

function notify() {
  for (const l of listeners) l();
}

function connect() {
  if (typeof window === "undefined") return;
  if ((window as unknown as { deviceConnector?: unknown }).deviceConnector) return;

  es = new EventSource("/api/media-stream?channel=state");

  es.addEventListener("media-state", (e) => {
    try {
      const next = JSON.parse(e.data);
      if (state && state.ts === next.ts && state.position === next.position && state.playbackStatus === next.playbackStatus) return;
      state = next;
      notify();
    } catch {}
  });

  es.onerror = () => {
    es?.close();
    es = null;
    reconnectTimer = setTimeout(connect, 3000);
  };
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  refCount++;
  if (refCount === 1 && !es) {
    connect();
  }
  return () => {
    listeners.delete(listener);
    refCount--;
    if (refCount === 0) {
      es?.close();
      es = null;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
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
