"use client";

import { useState } from "react";
import { Star, Sparkles, Award } from "lucide-react";
import type { PlayerRatingLeader } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  GlassPanel,
  SectionTitle,
  Flag,
  TeamName,
  RadialGauge,
  AnimatedNumber,
  StaggerReveal,
  StaggerItem,
  Kicker,
} from "@/components/ui";

export interface PlayerRatingsPanelProps {
  players: PlayerRatingLeader[];
  title?: string;
  limit?: number;
  className?: string;
}

/** Rating -> 0..1 fraction (SofaScore-style 0-10 scale). */
function ratingFrac(rating: number) {
  return Math.min(Math.max(rating / 10, 0), 1);
}

/** Neon hue for a rating band: gold (elite) -> green (strong) -> blue (solid). */
function ratingColor(rating: number) {
  if (rating >= 8.5) return "#F5C451"; // gold
  if (rating >= 7.5) return "#34D399"; // green
  return "#38BDF8"; // blue
}

/**
 * Player Ratings leaderboard (Man of the Tournament race). The #1 player gets a
 * hero row with a full RadialGauge; the rest are compact rows with a big number
 * and a slim rating meter. Presentational only — data arrives via props.
 * Tabular numerals throughout, dark-glass / neon-gold treatment.
 */
export function PlayerRatingsPanel({
  players,
  title = "Top Rated",
  limit = 8,
  className,
}: PlayerRatingsPanelProps) {
  const rows = players.slice(0, limit);
  const [leader, ...rest] = rows;

  return (
    <GlassPanel
      variant="heavy"
      glow="gold"
      className={cn("flex h-full w-full flex-col gap-lg rounded-panel p-lg", className)}
    >
      <SectionTitle
        title={title}
        kicker="Player of the Tournament"
        icon={Sparkles}
        accent="gold"
      />

      {leader ? <LeaderRow leader={leader} /> : null}

      {rest.length > 0 ? (
        <StaggerReveal className="flex min-h-0 flex-1 flex-col gap-sm" stagger={0.05}>
          {rest.map((p) => (
            <StaggerItem key={p.player.id}>
              <RatingRow leader={p} />
            </StaggerItem>
          ))}
        </StaggerReveal>
      ) : null}
    </GlassPanel>
  );
}

/** Hero #1 row: portrait, name/team, and a full RadialGauge of the rating. */
function LeaderRow({ leader }: { leader: PlayerRatingLeader }) {
  const { player, team, rating } = leader;
  const color = ratingColor(rating);

  return (
    <div className="relative flex items-center gap-lg overflow-hidden rounded-card glass-neon border border-gold/40 px-lg py-md shadow-glow-gold">
      {/* Gold leader accent bar */}
      <span
        aria-hidden
        className="absolute inset-y-md left-0 w-[4px] rounded-chip bg-gold shadow-gold-bar"
      />

      {/* Rank crown */}
      <div className="flex w-[52px] shrink-0 flex-col items-center gap-xs">
        <Award className="h-[36px] w-[36px] text-gold" aria-hidden />
        <span className="font-stat text-stat font-bold tabular leading-none neon-gold text-gold">
          1
        </span>
      </div>

      <PlayerAvatar leader={leader} highlight />

      <div className="flex min-w-0 flex-1 flex-col gap-xs">
        <span className="truncate font-display text-h2 font-semibold uppercase leading-none tracking-[0.02em] text-ink neon-gold">
          {player.name}
        </span>
        <span className="flex items-center gap-sm">
          <Flag team={team} size={26} />
          <TeamName team={team} variant="short" className="text-label text-ink-mute" />
        </span>
        <Kicker color="gold" className="mt-xs text-caption">
          Highest Rated Player
        </Kicker>
      </div>

      {/* Hero rating gauge */}
      <div className="shrink-0">
        <RadialGauge value={rating} max={10} label="Rating" size={132} color={color} />
      </div>
    </div>
  );
}

/** Compact row: rank, portrait, name/team, big rating number + slim meter. */
function RatingRow({ leader }: { leader: PlayerRatingLeader }) {
  const { rank, player, team, rating } = leader;
  const color = ratingColor(rating);
  const frac = ratingFrac(rating);

  return (
    <div className="flex items-center gap-md rounded-card glass-chip px-md py-sm transition-colors">
      {/* Rank */}
      <span className="w-[44px] shrink-0 text-center font-stat text-stat-lg font-bold tabular leading-none text-ink-mute">
        {rank}
      </span>

      <PlayerAvatar leader={leader} highlight={false} />

      {/* Name + team */}
      <div className="flex min-w-0 flex-1 flex-col gap-[4px]">
        <span className="truncate font-display text-h3 font-semibold uppercase leading-none tracking-[0.01em] text-ink-soft">
          {player.name}
        </span>
        <span className="flex items-center gap-sm">
          <Flag team={team} size={22} />
          <span className="font-condensed text-label uppercase tracking-[0.06em] text-ink-mute">
            {team.code}
          </span>
        </span>
      </div>

      {/* Slim rating meter */}
      <div className="hidden w-[140px] shrink-0 flex-col gap-[6px] xl:flex">
        <div className="h-[8px] w-full overflow-hidden rounded-chip bg-[rgba(255,255,255,0.08)]">
          <div
            className="h-full rounded-chip transition-[width] duration-700 ease-out"
            style={{
              width: `${frac * 100}%`,
              backgroundColor: color,
              boxShadow: `0 0 10px ${color}`,
            }}
          />
        </div>
        <span className="flex items-center gap-[4px] font-condensed text-caption uppercase tracking-[0.08em] text-ink-faint">
          <Star className="h-[12px] w-[12px]" aria-hidden />
          Form
        </span>
      </div>

      {/* Rating — the big number */}
      <div className="flex w-[104px] shrink-0 flex-col items-end gap-[2px]">
        <span className="leading-none" style={{ color }}>
          <AnimatedNumber
            value={rating}
            decimals={1}
            className="text-score font-bold leading-none"
          />
        </span>
        <span className="font-condensed text-caption uppercase tracking-[0.08em] text-ink-mute">
          Rating
        </span>
      </div>
    </div>
  );
}

/** Circular player photo; falls back to a jersey-number chip when no photo. */
function PlayerAvatar({
  leader,
  highlight,
}: {
  leader: PlayerRatingLeader;
  highlight: boolean;
}) {
  const { player, team } = leader;
  const [failed, setFailed] = useState(false);
  const size = highlight ? 64 : 52;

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
