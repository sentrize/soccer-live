"use client";

import { Trophy } from "lucide-react";
import type { RankingRow } from "@/lib/types";
import {
  GlassPanel,
  SectionTitle,
  Flag,
  TeamName,
  DeltaArrow,
  AnimatedNumber,
  StaggerReveal,
  StaggerItem,
} from "@/components/ui";
import { cn } from "@/lib/utils";

export interface RankingsPanelProps {
  rankings: RankingRow[];
}

/** Derive the movement direction from previous vs. current rank.
 *  Lower rank number = better position, so previousRank > rank means the team
 *  climbed (up). Missing previousRank is treated as "same". */
function deltaDir(row: RankingRow): "up" | "down" | "same" {
  if (row.previousRank == null) return "same";
  if (row.previousRank > row.rank) return "up";
  if (row.previousRank < row.rank) return "down";
  return "same";
}

/** FIFA world ranking list: rank, movement arrow, flag, team, points. */
export function RankingsPanel({ rankings }: RankingsPanelProps) {
  return (
    <GlassPanel
      variant="glass"
      className="flex h-full flex-col gap-lg rounded-panel p-xl"
    >
      <SectionTitle
        title="World Ranking"
        kicker="FIFA / Coca-Cola"
        icon={Trophy}
        accent="gold"
      />

      <StaggerReveal
        stagger={0.05}
        className="flex min-h-0 flex-1 flex-col gap-xs overflow-hidden"
      >
        {rankings.map((row) => {
          const dir = deltaDir(row);
          const isTop = row.rank === 1;

          return (
            <StaggerItem key={row.team.id}>
              <div
                className={cn(
                  "flex items-center gap-lg rounded-card px-lg py-md",
                  "border border-[rgba(255,255,255,0.06)] transition-colors",
                  isTop
                    ? "bg-[rgba(212,175,55,0.10)] border-gold/40 shadow-glow-gold"
                    : "bg-[rgba(255,255,255,0.03)] hover:bg-[rgba(255,255,255,0.05)]",
                )}
              >
                {/* Rank number */}
                <span
                  className={cn(
                    "w-[52px] shrink-0 text-right font-stat tabular text-stat-lg font-bold leading-none",
                    isTop ? "text-gold neon-gold" : "text-ink-soft",
                  )}
                >
                  {row.rank}
                </span>

                {/* Movement arrow */}
                <span className="flex w-[24px] shrink-0 justify-center">
                  <DeltaArrow dir={dir} />
                </span>

                {/* Flag */}
                <Flag team={row.team} size={44} className="shrink-0" />

                {/* Team name */}
                <TeamName
                  team={row.team}
                  variant="full"
                  className={cn(
                    "min-w-0 flex-1 truncate text-h3 leading-none",
                    isTop ? "text-ink" : "text-ink-soft",
                  )}
                />

                {/* Points */}
                <div className="flex shrink-0 items-baseline gap-xs">
                  <AnimatedNumber
                    value={row.points}
                    decimals={0}
                    className={cn(
                      "text-stat font-bold leading-none",
                      isTop ? "text-gold neon-gold" : "text-ink",
                    )}
                  />
                  <span className="font-ui text-label uppercase tracking-[0.08em] text-ink-faint">
                    pts
                  </span>
                </div>
              </div>
            </StaggerItem>
          );
        })}
      </StaggerReveal>
    </GlassPanel>
  );
}
