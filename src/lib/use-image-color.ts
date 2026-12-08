"use client";

import { useEffect, useState } from "react";

export function useImageColor(src: string | null | undefined): string | null {
  const [color, setColor] = useState<string | null>(null);

  useEffect(() => {
    if (!src) { setColor(null); return; }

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

        const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();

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
          } else {
            buckets.set(key, { r, g, b, count: 1 });
          }
        }

        let best: { r: number; g: number; b: number; count: number } | null = null;
        for (const bucket of buckets.values()) {
          const sat = Math.max(bucket.r / bucket.count, bucket.g / bucket.count, bucket.b / bucket.count)
            - Math.min(bucket.r / bucket.count, bucket.g / bucket.count, bucket.b / bucket.count);
          const score = bucket.count * (1 + sat / 255);
          if (!best || score > (best as typeof bucket & { score: number }).score) {
            best = Object.assign(bucket, { score });
          }
        }

        if (best) {
          const r = Math.round(best.r / best.count);
          const g = Math.round(best.g / best.count);
          const b = Math.round(best.b / best.count);
          setColor(`${r}, ${g}, ${b}`);
        }
      } catch {
        // CORS or canvas tainted — ignore
      }
    };
    img.src = src;
  }, [src]);

  return color;
}
