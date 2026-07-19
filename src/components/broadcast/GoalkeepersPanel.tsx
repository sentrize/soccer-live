"use client";

import { HandMetal, Shield, Hand, Star } from "lucide-react";
import type { GoalkeeperLeader } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  GlassPanel,
  SectionTitle,
  Flag,
  TeamName,
  AnimatedNumber,
  StaggerReveal,
  StaggerItem,
} from "@/components/ui";

export interface GoalkeepersPanelProps {
  keepers: GoalkeeperLeader[];
  title?: string;
  limit?: number;
  className?: string;
}

/**
 * Golden Glove leaderboard: rank, keeper flag + name + team, clean sheets,
 * saves, and live rating. Gold accent + crown treatment for #1. Presentational —
 * data arrives via props. Tabular numerals throughout.
 */
export function GoalkeepersPanel({
  keepers,
  title = "GOLDEN GLOVE",
  limit = 8,
  className,
}: GoalkeepersPanelProps) {
  const rows = keepers.slice(0, limit);

  return (
    <GlassPanel
      variant="heavy"
      glow="gold"
      className={cn("flex flex-col gap-lg rounded-panel p-lg", className)}
    >
      <SectionTitle title={title} kicker="Best Goalkeepers" icon={HandMetal} accent="gold" />

      {/* Column legend */}
      <div className="flex items-center gap-md px-md text-ink-mute">
        <span className="w-[44px]" aria-hidden />
        <span className="flex-1" aria-hidden />
        <div className="flex items-center gap-lg">
          <span className="flex w-[64px] items-center justify-end gap-xs">
            <Shield className="h-[16px] w-[16px]" aria-hidden />
            <span className="font-condensed text-caption uppercase tracking-[0.08em]">CS</span>
          </span>
          <span className="flex w-[64px] items-center justify-end gap-xs">
            <Hand className="h-[16px] w-[16px]" aria-hidden />
            <span className="font-condensed text-caption uppercase tracking-[0.08em]">SAV</span>
          </span>
          <span className="flex w-[72px] items-center justify-end gap-xs">
            <Star className="h-[16px] w-[16px]" aria-hidden />
            <span className="font-condensed text-caption uppercase tracking-[0.08em]">RTG</span>
          </span>
        </div>
      </div>

      <StaggerReveal stagger={0.05} className="flex flex-col gap-sm">
        {rows.map((k) => {
          const isLeader = k.rank === 1;
          return (
            <StaggerItem key={k.player.id}>
              <div
                className={cn(
                  "flex items-center gap-md rounded-card px-md py-sm transition-colors",
                  isLeader
                    ? "glass-neon border border-gold/40 shadow-glow-gold"
                    : "glass-chip",
                )}
              >
                {/* Rank */}
                <span
                  className={cn(
                    "flex w-[44px] shrink-0 items-center justify-center rounded-chip font-stat text-stat font-bold tabular",
                    isLeader
                      ? "bg-[image:var(--grad-gold)] text-void shadow-gold-bar"
                      : "text-ink-mute",
                  )}
                >
                  {k.rank}
                </span>

                {/* Keeper identity */}
                <Flag team={k.team} size={40} className="shrink-0" />
                <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
                  <span
                    className={cn(
                      "truncate font-display text-body-lg font-semibold uppercase leading-none tracking-[0.02em]",
                      isLeader ? "neon-gold text-gold" : "text-ink",
                    )}
                  >
                    {k.player.name}
                  </span>
                  <TeamName
                    team={k.team}
                    variant="short"
                    className="truncate text-caption font-medium normal-case tracking-normal text-ink-mute"
                  />
                </div>

                {/* Stats */}
                <div className="flex shrink-0 items-center gap-lg">
                  <span
                    className={cn(
                      "flex w-[64px] justify-end font-stat text-stat font-semibold tabular",
                      isLeader ? "text-gold" : "text-ink-soft",
                    )}
                  >
                    <AnimatedNumber value={k.cleanSheets} />
                  </span>
                  <span className="flex w-[64px] justify-end font-stat text-stat font-semibold tabular text-ink-soft">
                    <AnimatedNumber value={k.saves} />
                  </span>
                  <span
                    className={cn(
                      "flex w-[72px] justify-end font-stat text-stat-lg font-bold tabular",
                      isLeader ? "neon-gold text-gold" : "text-blue-electric",
                    )}
                  >
                    <AnimatedNumber value={k.rating} decimals={1} />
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
