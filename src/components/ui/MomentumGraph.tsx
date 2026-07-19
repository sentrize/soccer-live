"use client";

import { useEffect, useRef } from "react";
import { cn, clamp } from "@/lib/utils";

export interface MomentumGraphProps {
  points: { minute: number; value: number }[];
  homeColor?: string;
  awayColor?: string;
  className?: string;
}

/**
 * Momentum wave on an HTML canvas. Values are -100..100:
 * positive = home pressure (drawn above the zero line, homeColor),
 * negative = away pressure (drawn below, awayColor). DPI-aware; redraws on
 * points/size change and cleans up the ResizeObserver on unmount.
 */
export function MomentumGraph({
  points,
  homeColor = "#38BDF8",
  awayColor = "#C084FC",
  className,
}: MomentumGraphProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw = () => {
      const rect = wrap.getBoundingClientRect();
      const cssW = Math.max(1, rect.width);
      const cssH = Math.max(1, rect.height);
      // Bound DPR at 2 (OBS-friendly, crisp at 4K without wasteful cost).
      const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);

      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const pts = points;
      const mid = cssH / 2;

      // Zero baseline
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, mid);
      ctx.lineTo(cssW, mid);
      ctx.stroke();

      if (!pts || pts.length === 0) return;

      const n = pts.length;
      const xAt = (i: number) => (n === 1 ? cssW / 2 : (i / (n - 1)) * cssW);
      // value -100..100 -> y (invert so + is above the mid line)
      const yAt = (v: number) => mid - (clamp(v, -100, 100) / 100) * (mid - 2);

      // Build a smooth path across all points (quadratic midpoint smoothing).
      const linePath = () => {
        const p = new Path2D();
        p.moveTo(xAt(0), yAt(pts[0].value));
        for (let i = 1; i < n; i++) {
          const x0 = xAt(i - 1);
          const y0 = yAt(pts[i - 1].value);
          const x1 = xAt(i);
          const y1 = yAt(pts[i].value);
          const mx = (x0 + x1) / 2;
          const my = (y0 + y1) / 2;
          p.quadraticCurveTo(x0, y0, mx, my);
        }
        p.lineTo(xAt(n - 1), yAt(pts[n - 1].value));
        return p;
      };

      const line = linePath();

      // Fill above zero (home) — clip to the top half.
      const fillRegion = (clipTop: boolean, color: string) => {
        ctx.save();
        ctx.beginPath();
        if (clipTop) ctx.rect(0, 0, cssW, mid);
        else ctx.rect(0, mid, cssW, cssH - mid);
        ctx.clip();

        const area = new Path2D(line);
        area.lineTo(xAt(n - 1), mid);
        area.lineTo(xAt(0), mid);
        area.closePath();

        const grad = ctx.createLinearGradient(0, clipTop ? 0 : mid, 0, clipTop ? mid : cssH);
        if (clipTop) {
          grad.addColorStop(0, hexToRgba(color, 0.45));
          grad.addColorStop(1, hexToRgba(color, 0.02));
        } else {
          grad.addColorStop(0, hexToRgba(color, 0.02));
          grad.addColorStop(1, hexToRgba(color, 0.45));
        }
        ctx.fillStyle = grad;
        ctx.fill(area);
        ctx.restore();
      };

      fillRegion(true, homeColor);
      fillRegion(false, awayColor);

      // Stroke the wave on top (single crisp line).
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.stroke(line);

      // Live playhead dot at the newest point.
      const lx = xAt(n - 1);
      const ly = yAt(pts[n - 1].value);
      ctx.fillStyle = pts[n - 1].value >= 0 ? homeColor : awayColor;
      ctx.beginPath();
      ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
      ctx.fill();
    };

    draw();

    const ro = new ResizeObserver(() => draw());
    ro.observe(wrap);

    return () => ro.disconnect();
  }, [points, homeColor, awayColor]);

  return (
    <div ref={wrapRef} className={cn("relative h-[120px] w-full", className)}>
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}

function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((ch) => ch + ch).join("") : h;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return hex;
  return `rgba(${r},${g},${b},${alpha})`;
}
