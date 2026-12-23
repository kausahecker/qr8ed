"use client";

import { useEffect, useRef, useState } from "react";

type ParallaxOffset = { x: number; y: number };

export function useGyroParallax(enabled = true, intensity = 8): ParallaxOffset {
  const [offset, setOffset] = useState<ParallaxOffset>({ x: 0, y: 0 });
  const baseRef = useRef<{ beta: number; gamma: number } | null>(null);
  const rafRef = useRef<number>(0);
  const latestRef = useRef<ParallaxOffset>({ x: 0, y: 0 });

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const isTouch = "ontouchstart" in window;
    if (!isTouch) return;

    const handler = (e: DeviceOrientationEvent) => {
      const beta = e.beta ?? 0;
      const gamma = e.gamma ?? 0;

      if (!baseRef.current) {
        baseRef.current = { beta, gamma };
        return;
      }

      const dx = (gamma - baseRef.current.gamma) / 30;
      const dy = (beta - baseRef.current.beta) / 30;

      const clampedX = Math.max(-1, Math.min(1, dx));
      const clampedY = Math.max(-1, Math.min(1, dy));

      latestRef.current = {
        x: clampedX * intensity,
        y: clampedY * intensity,
      };

      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(() => {
          setOffset(latestRef.current);
          rafRef.current = 0;
        });
      }
    };

    window.addEventListener("deviceorientation", handler);
    return () => {
      window.removeEventListener("deviceorientation", handler);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      baseRef.current = null;
    };
  }, [enabled, intensity]);

  return offset;
}
