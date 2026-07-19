"use client";

import { motion } from "framer-motion";
import { cn, clamp } from "@/lib/utils";
import { AnimatedNumber } from "./AnimatedNumber";

export interface StatBarProps {
  label: string;
  home: number;
  away: number;
  unit?: string;
  max?: number;
  invert?: boolean;
}

const SPRING = { type: "spring" as const, stiffness: 120, damping: 22 };

/**
 * Comparison bar: label centered on top, two values meeting in the middle.
 * Each half fills from the center outward proportional to its share.
 * `invert` swaps which side reads as "better" (highlights the lower value).
 */
export function StatBar({ label, home, away, unit, max, invert = false }: StatBarProps) {
  const denom = max ?? home + away;
  const homeShare = denom > 0 ? clamp((home / denom) * 100, 0, 100) : 0;
  const awayShare = denom > 0 ? clamp((away / denom) * 100, 0, 100) : 0;

  // Leader highlight: normally higher wins; when inverted, lower wins.
  const homeLeads = invert ? home < away : home > away;
  const awayLeads = invert ? away < home : away > home;
  const decimals = Number.isInteger(home) && Number.isInteger(away) ? 0 : 1;

  return (
    <div className="flex w-full flex-col gap-xs">
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-md">
        <span
          className={cn(
            "font-stat text-stat tabular w-[64px] text-left",
            homeLeads ? "text-ink neon-gold" : "text-ink-mute",
          )}
        >
          <AnimatedNumber value={home} decimals={decimals} />
          {unit ? <span className="text-caption text-ink-faint">{unit}</span> : null}
        </span>
        <span className="text-center font-condensed text-label uppercase tracking-[0.06em] text-ink-mute">
          {label}
        </span>
        <span
          className={cn(
            "font-stat text-stat tabular w-[64px] text-right",
            awayLeads ? "text-ink neon-gold" : "text-ink-mute",
          )}
        >
          <AnimatedNumber value={away} decimals={decimals} />
          {unit ? <span className="text-caption text-ink-faint">{unit}</span> : null}
        </span>
      </div>

      <div className="flex h-[8px] w-full items-stretch gap-[3px]">
        {/* home half fills from the center leftward */}
        <div className="flex flex-1 justify-end overflow-hidden rounded-l-chip bg-[rgba(255,255,255,0.06)]">
          <motion.div
            className={cn("h-full origin-right", homeLeads ? "bg-gold" : "bg-blue-core")}
            style={{ width: `${homeShare}%` }}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={SPRING}
          />
        </div>
        {/* away half fills from the center rightward */}
        <div className="flex flex-1 justify-start overflow-hidden rounded-r-chip bg-[rgba(255,255,255,0.06)]">
          <motion.div
            className={cn("h-full origin-left", awayLeads ? "bg-gold" : "bg-purple-core")}
            style={{ width: `${awayShare}%` }}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={SPRING}
          />
        </div>
      </div>
    </div>
  );
}
