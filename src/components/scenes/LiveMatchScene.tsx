"use client";

import { useMemo } from "react";
import { Radio, Flame } from "lucide-react";
import type { Match, Stage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GlassPanel, Kicker } from "@/components/ui";
import { StaggerReveal, StaggerItem } from "@/components/ui";
import { LiveMatchCard } from "@/components/broadcast/LiveMatchCard";
import { StatsSpotlight } from "@/components/broadcast/StatsSpotlight";
import { useLiveMatches } from "@/lib/data/hooks";

/**
 * Knockout stages weigh heavier when choosing the "hottest" live match — a
 * tense 0-0 semi-final outranks a 4-3 group game. Higher = later round.
 */
const STAGE_HEAT: Record<Stage, number> = {
  GROUP: 0,
  ROUND_OF_32: 2,
  ROUND_OF_16: 3,
  QUARTER_FINAL: 4,
  SEMI_FINAL: 6,
  THIRD_PLACE: 3,
  FINAL: 8,
};

/**
 * "Heat" score for a live match: total goals + a knockout-stage bonus, with a
 * small nudge for a match that just scored and for later match minutes (more
 * consequential, closer to the whistle). Deterministic — no randomness.
 */
function heatOf(match: Match): number {
  const goals = (match.score?.home ?? 0) + (match.score?.away ?? 0);
  const stageBonus = STAGE_HEAT[match.stage] ?? 0;
  const justScored = match.justScored ? 1.5 : 0;
  const minuteNudge = Math.min(match.minute ?? 0, 120) / 200; // 0 → 0.6
  return goals + stageBonus + justScored + minuteNudge;
}

/**
 * LiveMatchScene — one hottest live match: a big featured LiveMatchCard on the
 * left (~60%) and a StatsSpotlight for the SAME match on the right (~40%).
 *
 * Fills the content band of the 1920×1080 stage (header + ticker are drawn by
 * the page frame). Guards for empty data with a tasteful on-air standby card.
 */
export default function LiveMatchScene() {
  const liveMatches = useLiveMatches();

  // Pick the single hottest live match. Memoized so we only recompute when the
  // live slice changes (not on every unrelated snapshot push).
  const hottest = useMemo<Match | null>(() => {
    if (!liveMatches || liveMatches.length === 0) return null;
    let best = liveMatches[0];
    let bestHeat = heatOf(best);
    for (let i = 1; i < liveMatches.length; i++) {
      const h = heatOf(liveMatches[i]);
      if (h > bestHeat) {
        best = liveMatches[i];
        bestHeat = h;
      }
    }
    return best;
  }, [liveMatches]);

  return (
    <div className="h-full w-full px-[96px] py-[24px]">
      {hottest ? (
        <StaggerReveal
          stagger={0.08}
          className="grid h-full w-full grid-cols-[3fr_2fr] gap-lg"
        >
          {/* Left ~60% — the featured hero match card. */}
          <StaggerItem className="flex min-h-0 items-stretch">
            <LiveMatchCard match={hottest} featured />
          </StaggerItem>

          {/* Right ~40% — deep live stats for the SAME match. */}
          <StaggerItem className="flex min-h-0 items-stretch">
            <StatsSpotlight match={hottest} />
          </StaggerItem>
        </StaggerReveal>
      ) : (
        <StandbyState />
      )}
    </div>
  );
}

/** On-air standby shown when no match is currently live (hooks start empty). */
function StandbyState() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <GlassPanel
        variant="heavy"
        glow="blue"
        className="relative flex max-w-[820px] flex-col items-center gap-lg overflow-hidden rounded-panel px-2xl py-3xl text-center"
      >
        {/* Ambient hero glow behind the standby card. */}
        <div
          className="pointer-events-none absolute inset-0 bg-[image:var(--glow-hero)] opacity-60"
          aria-hidden
        />
        <div className="relative z-10 flex items-center gap-md">
          <span className="flex h-[64px] w-[64px] items-center justify-center rounded-full glass-chip">
            <Radio className="h-[32px] w-[32px] text-blue-electric" aria-hidden />
          </span>
          <Flame className="h-[36px] w-[36px] text-gold neon-gold" aria-hidden />
        </div>
        <div className="relative z-10 flex flex-col items-center gap-sm">
          <Kicker color="live">Live Match</Kicker>
          <h2 className="font-display text-display-1 font-bold uppercase leading-none text-ink text-scrim">
            No Live Match Right Now
          </h2>
          <p className="max-w-[560px] font-ui text-body-lg leading-snug text-ink-mute">
            Standing by for the next kickoff — the hottest game on the pitch
            will feature here the moment play begins.
          </p>
        </div>
        <span
          className={cn(
            "relative z-10 mt-sm inline-flex items-center gap-sm rounded-chip glass-chip",
            "px-lg py-sm font-condensed text-label uppercase tracking-[0.08em] text-ink-soft",
          )}
        >
          <span className="live-dot" aria-hidden />
          Awaiting live coverage
        </span>
      </GlassPanel>
    </div>
  );
}
