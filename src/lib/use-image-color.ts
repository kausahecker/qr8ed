"use client";

import { useEffect, useState } from "react";

export type ImageColors = {
  primary: string;
  secondary: string;
  tertiary: string;
} | null;

export function useImageColor(src: string | null | undefined): string | null {
  const colors = useImageColors(src);
  return colors ? colors.primary : null;
}

export function useImageColors(src: string | null | undefined): ImageColors {
  const [colors, setColors] = useState<ImageColors>(null);

  useEffect(() => {
    if (!src) { setColors(null); return; }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const size = 64;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        const buckets = new Map<string, { r: number; g: number; b: number; count: number; satSum: number }>();

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
          if (a < 128) continue;

          const brightness = r * 0.299 + g * 0.587 + b * 0.114;
          if (brightness < 20 || brightness > 235) continue;

          const saturation = Math.max(r, g, b) - Math.min(r, g, b);
          if (saturation < 15) continue;

          const qr = Math.round(r / 32) * 32;
          const qg = Math.round(g / 32) * 32;
          const qb = Math.round(b / 32) * 32;
          const key = `${qr},${qg},${qb}`;

          const bucket = buckets.get(key);
          if (bucket) {
            bucket.r += r;
            bucket.g += g;
            bucket.b += b;
            bucket.count++;
            bucket.satSum += saturation;
          } else {
            buckets.set(key, { r, g, b, count: 1, satSum: saturation });
          }
        }

        const scored = [...buckets.values()].map((b) => {
          const avgSat = b.satSum / b.count;
          return {
            r: Math.round(b.r / b.count),
            g: Math.round(b.g / b.count),
            b: Math.round(b.b / b.count),
            score: b.count * (1 + avgSat / 255),
          };
        });

        scored.sort((a, b) => b.score - a.score);

        if (scored.length === 0) return;

        const toStr = (c: { r: number; g: number; b: number }) => `${c.r}, ${c.g}, ${c.b}`;

        const primary = scored[0];
        const secondary = scored.find((c) => colorDistance(c, primary) > 80) ?? scored[1] ?? primary;
        const tertiary = scored.find((c) => colorDistance(c, primary) > 80 && colorDistance(c, secondary) > 60) ?? scored[2] ?? secondary;

        setColors({
          primary: toStr(primary),
          secondary: toStr(secondary),
          tertiary: toStr(tertiary),
        });
      } catch {
        // CORS or canvas tainted
      }
    };
    img.src = src;
  }, [src]);

  return colors;
}

function colorDistance(a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }): number {
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
}
