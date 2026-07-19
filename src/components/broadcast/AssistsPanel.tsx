"use client";

import { Handshake, Target } from "lucide-react";
import type { AssistLeader } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  AnimatedNumber,
  Flag,
  GlassPanel,
  SectionTitle,
  StaggerItem,
  StaggerReveal,
} from "@/components/ui";

export interface AssistsPanelProps {
  assists: AssistLeader[];
}

/**
 * Assist leaderboard (Playmaker chart): rank, player photo/flag, name, team,
 * big assist count, and goals. Gold-accented leader row. Presentational only.
 */
export function AssistsPanel({ assists }: AssistsPanelProps) {
  return (
    <GlassPanel
      variant="heavy"
      className="flex h-full w-full flex-col gap-lg rounded-panel p-lg"
    >
      <SectionTitle
        title="Assists"
        kicker="Playmakers"
        icon={Handshake}
        accent="gold"
      />

      <StaggerReveal className="flex min-h-0 flex-1 flex-col gap-sm" stagger={0.05}>
        {assists.map((leader) => {
          const isLeader = leader.rank === 1;

          return (
            <StaggerItem key={leader.player.id}>
              <div
                className={cn(
                  "flex items-center gap-md rounded-card px-md py-sm",
                  "transition-colors",
                  isLeader
                    ? "glass-neon border border-[rgba(245,197,66,0.35)] shadow-glow-gold"
                    : "glass-chip",
                )}
              >
                {/* Rank */}
                <span
                  className={cn(
                    "w-[44px] shrink-0 text-center font-stat text-stat-lg font-bold tabular leading-none",
                    isLeader ? "neon-gold text-gold" : "text-ink-mute",
                  )}
                >
                  {leader.rank}
                </span>

                {/* Player photo (fallback to number chip) */}
                <PlayerAvatar leader={leader} isLeader={isLeader} />

                {/* Name + team */}
                <div className="flex min-w-0 flex-1 flex-col gap-[4px]">
                  <span
                    className={cn(
                      "truncate font-display text-h3 font-semibold uppercase leading-none tracking-[0.01em]",
                      isLeader ? "text-ink text-scrim" : "text-ink-soft",
                    )}
                  >
                    {leader.player.name}
                  </span>
                  <span className="flex items-center gap-sm">
                    <Flag team={leader.team} size={22} />
                    <span className="font-condensed text-label uppercase tracking-[0.06em] text-ink-mute">
                      {leader.team.code}
                    </span>
                  </span>
                </div>

                {/* Goals secondary stat */}
                <div className="flex w-[92px] shrink-0 flex-col items-center gap-[2px]">
                  <span className="flex items-center gap-[6px] text-ink-soft">
                    <Target className="h-[16px] w-[16px] text-ink-faint" aria-hidden />
                    <AnimatedNumber
                      value={leader.goals}
                      className="text-stat font-semibold text-ink-soft"
                    />
                  </span>
                  <span className="font-condensed text-caption uppercase tracking-[0.08em] text-ink-faint">
                    Goals
                  </span>
                </div>

                {/* Assists — the big number */}
                <div className="flex w-[128px] shrink-0 flex-col items-end gap-[2px]">
                  <AnimatedNumber
                    value={leader.assists}
                    className={cn(
                      "text-score font-bold leading-none",
                      isLeader ? "neon-gold text-gold" : "text-ink text-scrim",
                    )}
                  />
                  <span className="font-condensed text-caption uppercase tracking-[0.08em] text-ink-mute">
                    Assists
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

/** Circular player photo; falls back to a jersey-number chip when no photo. */
function PlayerAvatar({
  leader,
  isLeader,
}: {
  leader: AssistLeader;
  isLeader: boolean;
}) {
  const ring = isLeader
    ? "ring-2 ring-[rgba(245,197,66,0.65)] shadow-glow-gold"
    : "ring-1 ring-[rgba(255,255,255,0.14)]";

  if (leader.player.photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={leader.player.photo}
        alt={leader.player.name}
        width={52}
        height={52}
        className={cn("h-[52px] w-[52px] shrink-0 rounded-full object-cover", ring)}
      />
    );
  }

  return (
    <span
      className={cn(
        "flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full glass-chip",
        "font-stat text-stat font-bold tabular text-ink-soft",
        ring,
      )}
      aria-label={leader.player.name}
    >
      {leader.player.number}
    </span>
  );
}
