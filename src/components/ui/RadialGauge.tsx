"use client";

import { useId } from "react";
import { clamp } from "@/lib/utils";
import { AnimatedNumber } from "./AnimatedNumber";

export interface RadialGaugeProps {
  value: number;
  max?: number;
  label?: string;
  unit?: string;
  size?: number;
  color?: string;
}

/**
 * SVG ring gauge. Animates strokeDashoffset via CSS transition (resolution-
 * independent, 4K-safe). Center shows the animated value + optional label.
 */
export function RadialGauge({
  value,
  max = 100,
  label,
  unit,
  size = 140,
  color = "#38BDF8",
}: RadialGaugeProps) {
  const gid = useId();
  const stroke = Math.max(6, Math.round(size * 0.09));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = max > 0 ? clamp(value / max, 0, 1) : 0;
  const offset = c * (1 - frac);
  const cx = size / 2;
  const cy = size / 2;
  const decimals = Number.isInteger(value) ? 0 : 1;

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ filter: "drop-shadow(0 0 8px rgba(56,189,248,0.35))" }}
      >
        <defs>
          <linearGradient id={`gauge-${gid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor={color} stopOpacity={0.65} />
          </linearGradient>
        </defs>
        {/* track */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.10)"
          strokeWidth={stroke}
        />
        {/* progress — rotated so 0% starts at top */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={`url(#gauge-${gid})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          transform={`rotate(-90 ${cx} ${cy})`}
          style={{
            strokeDashoffset: offset,
            transition: "stroke-dashoffset 0.9s cubic-bezier(0.16,1,0.3,1)",
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="flex items-baseline gap-[2px] font-stat text-stat-lg font-bold text-ink">
          <AnimatedNumber value={value} decimals={decimals} />
          {unit ? <span className="text-body text-ink-mute">{unit}</span> : null}
        </span>
        {label ? (
          <span className="mt-[2px] font-condensed text-caption uppercase tracking-[0.06em] text-ink-mute">
            {label}
          </span>
        ) : null}
      </div>
    </div>
  );
}
