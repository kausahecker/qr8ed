"use client";

import { useRef, useEffect, useCallback, useState } from "react";

type WaveformProps = {
  waveform: number[];
  progress?: number;
  onSeek?: (pct: number) => void;
  variant?: "compact" | "full";
  className?: string;
  color?: string;
  isPlaying?: boolean;
};

export function generateWaveform(audioBuffer: AudioBuffer): number[] {
  const rawData = audioBuffer.getChannelData(0);
  const bars = 150;
  const blockSize = Math.floor(rawData.length / bars);
  const peaks: number[] = [];
  let globalMax = 0;

  for (let i = 0; i < bars; i++) {
    let peak = 0;
    const start = i * blockSize;
    const end = Math.min(start + blockSize, rawData.length);
    for (let j = start; j < end; j++) {
      const abs = Math.abs(rawData[j]);
      if (abs > peak) peak = abs;
    }
    peaks.push(peak);
    if (peak > globalMax) globalMax = peak;
  }

  if (globalMax === 0) return peaks.map(() => 0);
  return peaks.map((p) => p / globalMax);
}

export default function Waveform({
  waveform,
  progress = 0,
  onSeek,
  variant = "full",
  className,
  color,
  isPlaying,
}: WaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const [hoverX, setHoverX] = useState<number | null>(null);
  const animRef = useRef<number>(0);
  const pulsePhase = useRef(0);

  const isCompact = variant === "compact";
  const height = isCompact ? 32 : 64;
  const barWidth = isCompact ? 2 : 3;
  const gap = 1;

  const getPct = useCallback((clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, []);

  const [dragPct, setDragPct] = useState<number | null>(null);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (!onSeek) return;
    e.preventDefault();
    dragging.current = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDragPct(getPct(e.clientX));
  }, [onSeek, getPct]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) setHoverX(e.clientX - rect.left);
    if (!dragging.current || !onSeek) return;
    e.preventDefault();
    setDragPct(getPct(e.clientX));
  }, [onSeek, getPct]);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (!dragging.current) return;
    dragging.current = false;
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    const pct = getPct(e.clientX);
    setDragPct(null);
    if (onSeek) onSeek(pct);
  }, [onSeek, getPct]);

  const handlePointerLeave = useCallback(() => {
    setHoverX(null);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || waveform.length === 0) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = container.clientWidth;
    const h = height;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.scale(dpr, dpr);

    const draw = () => {
      ctx.clearRect(0, 0, w, h);

      const totalBars = waveform.length;
      const totalBarSpace = barWidth + gap;
      const scaleFactor = w / (totalBars * totalBarSpace);
      const progressX = (dragPct ?? progress) * w;

      const accentColor = color || getComputedStyle(container).getPropertyValue("--color-accent").trim() || "#b8a67e";
      const mutedColor = "rgba(255,255,255,0.08)";
      const hoverColor = "rgba(255,255,255,0.15)";

      const minBarH = isCompact ? 2 : 3;
      const maxBarH = h - 2;
      const pulseAmp = isPlaying ? Math.sin(pulsePhase.current) * 0.06 : 0;

      for (let i = 0; i < totalBars; i++) {
        const x = i * totalBarSpace * scaleFactor;
        const bw = barWidth * scaleFactor;
        const amp = Math.min(1, Math.max(0, waveform[i] + (isPlaying ? pulseAmp * waveform[i] : 0)));
        const barH = Math.max(minBarH, amp * maxBarH);
        const y = h - barH;
        const radius = Math.min(bw / 2, 1.5);

        const isFilled = x + bw <= progressX;
        const isPartial = x < progressX && x + bw > progressX;
        const isHovered = hoverX !== null && x <= hoverX && x + bw >= hoverX;

        if (isPartial) {
          const filledW = progressX - x;
          ctx.beginPath();
          ctx.roundRect(x, y, filledW, barH, [radius, 0, 0, radius]);
          ctx.fillStyle = accentColor;
          ctx.fill();

          ctx.beginPath();
          ctx.roundRect(x + filledW, y, bw - filledW, barH, [0, radius, radius, 0]);
          ctx.fillStyle = isHovered ? hoverColor : mutedColor;
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.roundRect(x, y, bw, barH, [radius, radius, 0, 0]);
          ctx.fillStyle = isFilled ? accentColor : (isHovered ? hoverColor : mutedColor);
          ctx.fill();
        }
      }

      if (hoverX !== null && onSeek) {
        ctx.beginPath();
        ctx.moveTo(hoverX, 0);
        ctx.lineTo(hoverX, h);
        ctx.strokeStyle = "rgba(255,255,255,0.2)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    };

    draw();

    if (isPlaying) {
      let running = true;
      const animate = () => {
        if (!running) return;
        pulsePhase.current += 0.08;
        draw();
        animRef.current = requestAnimationFrame(animate);
      };
      animRef.current = requestAnimationFrame(animate);
      return () => { running = false; cancelAnimationFrame(animRef.current); };
    }
  }, [waveform, progress, dragPct, hoverX, variant, color, isPlaying, height, barWidth, gap, isCompact, onSeek]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => {
      const canvas = canvasRef.current;
      if (canvas) canvas.dispatchEvent(new Event("resize"));
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  if (waveform.length === 0) return null;

  return (
    <div
      ref={containerRef}
      className={`relative w-full touch-none ${onSeek ? "cursor-pointer" : ""} ${className ?? ""}`}
      style={{ height }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerLeave}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}
