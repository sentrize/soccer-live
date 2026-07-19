"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

export interface SparklineProps {
  data: number[];
  color?: string;
  className?: string;
}

/** Small SVG polyline sparkline with a soft area fill. */
export function Sparkline({ data, color = "#38BDF8", className }: SparklineProps) {
  const gid = useId();
  const W = 120;
  const H = 32;
  const pad = 2;

  if (!data || data.length === 0) {
    return <svg className={cn(className)} width={W} height={H} viewBox={`0 0 ${W} ${H}`} />;
  }

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const n = data.length;

  const xAt = (i: number) => (n === 1 ? W / 2 : pad + (i / (n - 1)) * (W - pad * 2));
  const yAt = (v: number) => H - pad - ((v - min) / range) * (H - pad * 2);

  const linePoints = data.map((v, i) => `${xAt(i).toFixed(2)},${yAt(v).toFixed(2)}`).join(" ");
  const areaPoints = `${xAt(0).toFixed(2)},${H} ${linePoints} ${xAt(n - 1).toFixed(2)},${H}`;

  return (
    <svg
      className={cn(className)}
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id={`spark-${gid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={color} stopOpacity={0.35} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <polygon points={areaPoints} fill={`url(#spark-${gid})`} />
      <polyline
        points={linePoints}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
