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
let eventSource: EventSource | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectDelay = 1000;
const MAX_RECONNECT_DELAY = 30000;

function notify() {
  for (const l of listeners) l();
}

function applyState(next: MediaSSEState | null) {
  if (!next) {
    if (state !== null) {
      state = null;
      notify();
    }
    return;
  }
  if (state && state.ts === next.ts && state.playbackStatus === next.playbackStatus && state.position === next.position) return;
  state = next;
  notify();
}

function connectSSE() {
  if (typeof window === "undefined") return;
  if ((window as unknown as { deviceConnector?: unknown }).deviceConnector) return;
  if (navigator.userAgent.includes("qr8ed/android")) return;

  try {
    eventSource = new EventSource("/api/media-stream?channel=state");

    eventSource.addEventListener("media-state", (e) => {
      try {
        const data = JSON.parse((e as MessageEvent).data) as MediaSSEState;
        reconnectDelay = 1000;
        applyState(data);
      } catch {}
    });

    eventSource.onopen = () => {
      reconnectDelay = 1000;
    };

    eventSource.onerror = () => {
      closeSSE();
      scheduleReconnect();
    };
  } catch {
    scheduleReconnect();
  }
}

function closeSSE() {
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
}

function scheduleReconnect() {
  if (refCount === 0) return;
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (refCount > 0) connectSSE();
  }, reconnectDelay);
  reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT_DELAY);
}

function startListening() {
  if (typeof window === "undefined") return;
  if ((window as unknown as { deviceConnector?: unknown }).deviceConnector) return;
  if (navigator.userAgent.includes("qr8ed/android")) return;

  connectSSE();
}

function stopListening() {
  closeSSE();
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  reconnectDelay = 1000;
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  refCount++;
  if (refCount === 1) {
    startListening();
  }
  return () => {
    listeners.delete(listener);
    refCount--;
    if (refCount === 0) {
      stopListening();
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
