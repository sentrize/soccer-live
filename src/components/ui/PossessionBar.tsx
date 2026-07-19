"use client";

import { motion } from "framer-motion";
import type { Team } from "@/lib/types";
import { cn, clamp } from "@/lib/utils";
import { AnimatedNumber } from "./AnimatedNumber";

export interface PossessionBarProps {
  home: number;
  away: number;
  homeTeam?: Team;
  awayTeam?: Team;
  className?: string;
}

const SPRING = { type: "spring" as const, stiffness: 120, damping: 20 };

/**
 * Two-segment horizontal split bar (home vs away). Widths animate via scaleX
 * (transform-only, no layout thrash). Team colors + % labels.
 */
export function PossessionBar({
  home,
  away,
  homeTeam,
  awayTeam,
  className,
}: PossessionBarProps) {
  const total = home + away;
  // Normalize to 0..100 so the two segments always fill the track.
  const homePct = total > 0 ? clamp((home / total) * 100, 0, 100) : 50;
  const awayPct = 100 - homePct;

  const homeColor = homeTeam?.primaryColor ?? "#1E4BD8";
  const awayColor = awayTeam?.primaryColor ?? "#7C3AED";

  return (
    <div className={cn("flex flex-col gap-sm", className)}>
      <div className="flex items-center justify-between font-stat text-stat tabular">
        <span className="flex items-center gap-sm text-ink-soft">
          <AnimatedNumber value={homePct} decimals={0} />
          <span className="text-ink-mute text-caption">%</span>
        </span>
        <span className="flex items-center gap-sm text-ink-soft">
          <span className="text-ink-mute text-caption">%</span>
          <AnimatedNumber value={awayPct} decimals={0} />
        </span>
      </div>

      <div className="relative flex h-[14px] w-full overflow-hidden rounded-chip bg-[rgba(255,255,255,0.06)]">
        <motion.div
          className="h-full origin-left"
          style={{ flex: `${homePct} 0 0%`, background: homeColor }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={SPRING}
        />
        <motion.div
          className="h-full origin-right"
          style={{ flex: `${awayPct} 0 0%`, background: awayColor }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={SPRING}
        />
        {/* Static neon divider glow at the meeting point */}
        <div
          className="pointer-events-none absolute top-0 bottom-0 w-[2px] -translate-x-1/2 bg-white/70"
          style={{ left: `${homePct}%`, boxShadow: "0 0 8px rgba(255,255,255,0.6)" }}
          aria-hidden
        />
      </div>
    </div>
  );
}
