"use client";

import { cn } from "@/lib/utils";

export interface LiveBadgeProps {
  minute?: number | string;
  className?: string;
}

/** Pulsing LIVE chip with an optional live minute (e.g. 67 -> "67'"). */
export function LiveBadge({ minute, className }: LiveBadgeProps) {
  const minuteLabel =
    minute === undefined || minute === null
      ? null
      : typeof minute === "number"
        ? `${minute}'`
        : minute;

  return (
    <span
      className={cn(
        "glass-chip inline-flex items-center gap-sm px-md py-xs",
        "font-condensed text-label uppercase tracking-[0.08em] leading-none",
        className,
      )}
    >
      <span className="live-dot" aria-hidden />
      <span className="text-live neon-green">LIVE</span>
      {minuteLabel ? (
        <span className="tabular font-stat text-ink-soft">{minuteLabel}</span>
      ) : null}
    </span>
  );
}
