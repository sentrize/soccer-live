"use client";

import { useState } from "react";
import { Trophy, Goal, Feather } from "lucide-react";
import type { ScorerLeader } from "@/lib/types";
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

export interface TopScorersPanelProps {
  scorers: ScorerLeader[];
  title?: string;
  limit?: number;
}

/**
 * Golden Boot leaderboard. Rank, player photo (falls back to flag), name, team,
 * big goals count (AnimatedNumber) and assists. #1 gets the gold treatment.
 * Presentational only — data arrives via props.
 */
export function TopScorersPanel({
  scorers,
  title = "Golden Boot",
  limit = 10,
}: TopScorersPanelProps) {
  const rows = scorers.slice(0, limit);

  return (
    <GlassPanel
      variant="heavy"
      className="flex h-full min-h-0 flex-col gap-md overflow-hidden rounded-panel p-lg"
    >
      <SectionTitle title={title} kicker="Top Scorers" icon={Trophy} accent="gold" />

      <StaggerReveal className="flex min-h-0 flex-1 flex-col gap-sm overflow-hidden" stagger={0.05}>
        {rows.map((s) => (
          <StaggerItem key={s.player.id}>
            <ScorerRow scorer={s} />
          </StaggerItem>
        ))}
      </StaggerReveal>
    </GlassPanel>
  );
}

function ScorerRow({ scorer }: { scorer: ScorerLeader }) {
  const { rank, player, team, goals, assists, penalties } = scorer;
  const isLeader = rank === 1;

  return (
    <div
      className={cn(
        "group relative flex items-center gap-sm overflow-hidden rounded-card px-md py-sm transition-colors",
        isLeader
          ? "glass-neon shadow-glow-gold ring-1 ring-[color:var(--color-gold,#f5c451)]/40"
          : "glass-chip",
      )}
    >
      {/* Gold leader accent bar */}
      {isLeader && (
        <span
          aria-hidden
          className="absolute inset-y-sm left-0 w-[4px] rounded-chip bg-gold shadow-gold-bar"
        />
      )}

      {/* Rank / trophy */}
      <div
        className={cn(
          "flex w-[30px] shrink-0 items-center justify-center font-stat tabular leading-none",
          isLeader ? "text-h2 text-gold neon-gold" : "text-stat text-ink-mute",
        )}
      >
        {isLeader ? <Trophy className="h-[28px] w-[28px] text-gold" aria-hidden /> : rank}
      </div>

      {/* Avatar */}
      <PlayerAvatar scorer={scorer} highlight={isLeader} />

      {/* Player identity — flexible, truncates */}
      <div className="flex min-w-0 flex-1 flex-col gap-[2px]">
        <span
          className={cn(
            "truncate font-display font-semibold uppercase leading-tight tracking-[0.02em]",
            isLeader ? "text-h3 text-ink neon-gold" : "text-body-lg text-ink-soft",
          )}
        >
          {player.name}
        </span>
        <span className="flex min-w-0 items-center gap-xs">
          <Flag team={team} size={18} rounded className="shrink-0" />
          <TeamName
            team={team}
            variant="code"
            className="truncate font-condensed text-label uppercase tracking-[0.04em] text-ink-mute"
          />
          {penalties > 0 && (
            <span className="shrink-0 font-stat tabular text-caption text-ink-faint">
              · {penalties}P
            </span>
          )}
        </span>
      </div>

      {/* Assists (compact) */}
      <div className="flex shrink-0 flex-col items-center leading-none">
        <span className="flex items-center gap-[3px] font-stat tabular text-body text-ink-soft">
          <Feather className="h-[15px] w-[15px] text-blue-electric" aria-hidden />
          {assists}
        </span>
        <span className="mt-[3px] text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-ink-faint">
          Ast
        </span>
      </div>

      {/* Goals — the hero number (compact) */}
      <div className="flex shrink-0 flex-col items-center leading-none">
        <span
          className={cn(
            "flex items-center gap-[3px] font-stat tabular leading-none",
            isLeader ? "text-stat-lg text-gold neon-gold" : "text-stat-lg text-ink",
          )}
        >
          <Goal
            className={cn("shrink-0", isLeader ? "h-[20px] w-[20px] text-gold" : "h-[18px] w-[18px] text-ink-mute")}
            aria-hidden
          />
          <AnimatedNumber value={goals} />
        </span>
        <span
          className={cn(
            "mt-[3px] text-[0.625rem] font-semibold uppercase tracking-[0.08em]",
            isLeader ? "text-gold" : "text-ink-faint",
          )}
        >
          Goals
        </span>
      </div>
    </div>
  );
}

function PlayerAvatar({
  scorer,
  highlight,
}: {
  scorer: ScorerLeader;
  highlight: boolean;
}) {
  const { player, team } = scorer;
  const [failed, setFailed] = useState(false);
  const size = highlight ? 50 : 40;

  const ringClass = cn(
    "shrink-0 overflow-hidden rounded-full",
    highlight
      ? "ring-2 ring-gold shadow-glow-gold"
      : "ring-1 ring-[rgba(255,255,255,0.14)]",
  );

  if (player.photo && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={player.photo}
        alt={player.name}
        width={size}
        height={size}
        onError={() => setFailed(true)}
        className={cn(ringClass, "object-cover")}
        style={{ width: size, height: size }}
      />
    );
  }

  // Fallback: flag inside a circular frame.
  return (
    <span
      className={cn(ringClass, "inline-flex items-center justify-center glass-chip")}
      style={{ width: size, height: size }}
      aria-label={team.name}
    >
      <Flag team={team} size={Math.round(size * 0.62)} rounded={false} />
    </span>
  );
}
