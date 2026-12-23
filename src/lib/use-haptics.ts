"use client";

import { useCallback, useRef } from "react";

type ImpactStyle = "light" | "medium" | "heavy";

let Haptics: any = null;
let loaded = false;

async function loadHaptics() {
  if (loaded) return Haptics;
  loaded = true;
  try {
    const mod = await import("@capacitor/haptics");
    Haptics = mod.Haptics;
  } catch {}
  return Haptics;
}

export function useHaptics() {
  const hapticsRef = useRef<any>(null);

  const getHaptics = useCallback(async () => {
    if (hapticsRef.current) return hapticsRef.current;
    const h = await loadHaptics();
    hapticsRef.current = h;
    return h;
  }, []);

  const impact = useCallback(async (style: ImpactStyle = "light") => {
    const h = await getHaptics();
    if (!h) return;
    try {
      await h.impact({ style: style === "light" ? "LIGHT" : style === "medium" ? "MEDIUM" : "HEAVY" });
    } catch {}
  }, [getHaptics]);

  const notification = useCallback(async (type: "success" | "warning" | "error" = "success") => {
    const h = await getHaptics();
    if (!h) return;
    try {
      await h.notification({ type: type === "success" ? "SUCCESS" : type === "warning" ? "WARNING" : "ERROR" });
    } catch {}
  }, [getHaptics]);

  const selectionChanged = useCallback(async () => {
    const h = await getHaptics();
    if (!h) return;
    try {
      await h.selectionChanged();
    } catch {}
  }, [getHaptics]);

  return { impact, notification, selectionChanged };
}
