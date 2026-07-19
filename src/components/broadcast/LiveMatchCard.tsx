"use client";

import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { MapPin, Trophy, Square, Radio } from "lucide-react";
import type { Match, MatchStatus, TeamMatchStats } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  GlassPanel,
  Kicker,
  Flag,
  TeamName,
  LiveBadge,
  PossessionBar,
  StatBar,
  MomentumGraph,
  AnimatedNumber,
} from "@/components/ui";

export interface LiveMatchCardProps {
  match: Match;
  featured?: boolean;
}

const LIVE_STATUSES: MatchStatus[] = ["LIVE", "LIVE_2H", "EXTRA_TIME", "PENALTIES"];

/** Human-readable clock/status label for the match timer chip. */
function statusLabel(match: Match): string {
  switch (match.status) {
    case "SCHEDULED":
      return "KO";
    case "HALFTIME":
      return "HT";
    case "FINISHED":
      return "FT";
    case "PENALTIES":
      return "PENS";
    case "EXTRA_TIME":
      return `${match.minute}'`;
    case "POSTPONED":
      return "PP";
    case "SUSPENDED":
      return "SUSP";
    default:
      return `${match.minute}'`;
  }
}

/** A safe empty stat line so the card renders even without a `stats` payload. */
const EMPTY_STATS: TeamMatchStats = {
  possession: 50,
  shots: 0,
  shotsOnTarget: 0,
  corners: 0,
  fouls: 0,
  yellowCards: 0,
  redCards: 0,
  offsides: 0,
  passes: 0,
  passAccuracy: 0,
  xg: 0,
  saves: 0,
};

/** Small card-count pip cluster (yellow / red). */
function CardPips({
  yellow,
  red,
  align,
}: {
  yellow: number;
  red: number;
  align: "left" | "right";
}) {
  if (yellow <= 0 && red <= 0) {
    return <span className="text-caption text-ink-faint">—</span>;
  }
  return (
    <span
      className={cn(
        "inline-flex items-center gap-xs",
        align === "right" && "flex-row-reverse",
      )}
    >
      {yellow > 0 ? (
        <span className="inline-flex items-center gap-[3px]">
          <Square
            className="h-[16px] w-[16px] fill-card-yellow text-card-yellow"
            aria-hidden
          />
          <span className="tabular font-stat text-body text-ink-soft">{yellow}</span>
        </span>
      ) : null}
      {red > 0 ? (
        <span className="inline-flex items-center gap-[3px]">
          <Square className="h-[16px] w-[16px] fill-danger text-danger" aria-hidden />
          <span className="tabular font-stat text-body text-ink-soft">{red}</span>
        </span>
      ) : null}
    </span>
  );
}

/**
 * LiveMatchCard — the full broadcast match card.
 *
 * Presentational: everything arrives via `match`. `featured` upgrades to the
 * larger hero layout (bigger score, wider stat rail, taller momentum graph).
 * An animated neon-gold glow pulses when `match.justScored` is set.
 */
export function LiveMatchCard({ match, featured = false }: LiveMatchCardProps) {
  const reduced = useReducedMotion();

  const { home, away, score, stats, momentum } = match;
  const hs = stats?.home ?? EMPTY_STATS;
  const as = stats?.away ?? EMPTY_STATS;

  const isLive = LIVE_STATUSES.includes(match.status);
  const scored = match.justScored ?? null;
  const hasStats = Boolean(match.stats);

  const homeFormation = match.lineups?.home.formation;
  const awayFormation = match.lineups?.away.formation;

  const glowColor =
    scored === "home"
      ? home.primaryColor
      : scored === "away"
        ? away.primaryColor
        : "#F5C044";

  // Sizing that adapts between compact and hero (px-based for the 1920×1080 stage).
  const scoreClass = featured ? "text-score-hero" : "text-score";
  const flagSize = featured ? 84 : 60;
  const nameClass = featured ? "text-h1" : "text-h3";
  const momentumHeight = featured ? "h-[140px]" : "h-[104px]";

  return (
    <GlassPanel
      variant="heavy"
      glow={scored ? "gold" : "none"}
      className={cn(
        "relative flex w-full flex-col overflow-hidden rounded-panel",
        featured ? "gap-xl p-xl" : "gap-lg p-lg",
      )}
    >
      {/* Animated goal glow — pulsing rim + wash in the scoring team's color. */}
      <AnimatePresence>
        {scored ? (
          <motion.div
            key="goal-glow"
            className="pointer-events-none absolute inset-0 z-10 rounded-panel"
            initial={{ opacity: 0 }}
            animate={
              reduced
                ? { opacity: 0.55 }
                : { opacity: [0, 0.9, 0.5, 0.9, 0.5] }
            }
            exit={{ opacity: 0 }}
            transition={
              reduced
                ? { duration: 0.2 }
                : { duration: 1.6, repeat: Infinity, ease: "easeInOut" }
            }
            style={{
              boxShadow: `inset 0 0 0 2px ${glowColor}, inset 0 0 60px ${glowColor}55, 0 0 48px ${glowColor}66`,
            }}
            aria-hidden
          />
        ) : null}
      </AnimatePresence>

      {/* ── Header: competition + venue · live/timer chip ────────────────── */}
      <div className="flex items-start justify-between gap-lg">
        <div className="flex flex-col gap-xs">
          <Kicker color="gold" className="flex items-center gap-sm">
            <Trophy className="h-[16px] w-[16px]" aria-hidden />
            {match.competition}
            {match.round ? <span className="text-ink-mute">· {match.round}</span> : null}
          </Kicker>
          <span className="flex items-center gap-sm font-condensed text-label uppercase tracking-[0.06em] text-ink-mute">
            <MapPin className="h-[14px] w-[14px]" aria-hidden />
            {match.venue.name}
            <span className="text-ink-faint">
              · {match.venue.city}, {match.venue.country}
            </span>
          </span>
        </div>

        {isLive ? (
          <LiveBadge minute={statusLabel(match)} />
        ) : (
          <span className="glass-chip inline-flex items-center gap-sm px-md py-xs font-condensed text-label uppercase tracking-[0.08em] leading-none">
            <Radio className="h-[14px] w-[14px] text-ink-mute" aria-hidden />
            <span className="tabular font-stat text-ink-soft">{statusLabel(match)}</span>
          </span>
        )}
      </div>

      {/* ── Scoreline: home | score+timer | away ─────────────────────────── */}
      <div className="relative z-20 flex items-center justify-between gap-lg">
        {/* Home */}
        <div className="flex min-w-0 flex-1 items-center gap-md">
          <Flag team={home} size={flagSize} rounded className="shrink-0" />
          <div className="flex min-w-0 flex-col">
            <TeamName
              team={home}
              variant="full"
              className={cn("truncate font-display uppercase leading-tight", nameClass)}
            />
            <span className="mt-xs flex items-center gap-sm font-condensed text-label uppercase tracking-[0.06em] text-ink-mute">
              <span className="tabular">{home.code}</span>
              {homeFormation ? (
                <span className="tabular text-ink-faint">· {homeFormation}</span>
              ) : null}
            </span>
          </div>
        </div>

        {/* Score */}
        <div className="flex shrink-0 flex-col items-center gap-xs px-md">
          <div
            className={cn(
              "flex items-center gap-sm font-stat font-bold leading-none tabular text-ink text-scrim",
              scoreClass,
            )}
          >
            <AnimatedNumber value={score.home} decimals={0} />
            <span className="px-xs text-ink-faint">:</span>
            <AnimatedNumber value={score.away} decimals={0} />
          </div>
          {score.penaltiesHome !== undefined && score.penaltiesAway !== undefined ? (
            <span className="tabular font-stat text-body text-gold neon-gold">
              ({score.penaltiesHome}-{score.penaltiesAway} pens)
            </span>
          ) : (match.status === "HALFTIME" || match.status === "LIVE_2H") &&
            score.halftimeHome !== undefined &&
            score.halftimeAway !== undefined ? (
            <span className="tabular font-stat text-caption text-ink-faint">
              HT {score.halftimeHome}-{score.halftimeAway}
            </span>
          ) : null}
        </div>

        {/* Away */}
        <div className="flex min-w-0 flex-1 items-center justify-end gap-md text-right">
          <div className="flex min-w-0 flex-col items-end">
            <TeamName
              team={away}
              variant="full"
              className={cn("truncate font-display uppercase leading-tight", nameClass)}
            />
            <span className="mt-xs flex items-center gap-sm font-condensed text-label uppercase tracking-[0.06em] text-ink-mute">
              {awayFormation ? (
                <span className="tabular text-ink-faint">{awayFormation} ·</span>
              ) : null}
              <span className="tabular">{away.code}</span>
            </span>
          </div>
          <Flag team={away} size={flagSize} rounded className="shrink-0" />
        </div>
      </div>

      {hasStats ? (
        <>
          {/* ── Possession ───────────────────────────────────────────────── */}
          <div className="relative z-20 flex flex-col gap-sm">
            <Kicker color="mute">Possession</Kicker>
            <PossessionBar
              home={hs.possession}
              away={as.possession}
              homeTeam={home}
              awayTeam={away}
            />
          </div>

          {/* ── Comparison stat rail ─────────────────────────────────────── */}
          <div
            className={cn(
              "relative z-20 grid gap-md",
              featured ? "grid-cols-2 gap-x-2xl" : "grid-cols-1",
            )}
          >
            <StatBar label="Shots" home={hs.shots} away={as.shots} />
            <StatBar label="On Target" home={hs.shotsOnTarget} away={as.shotsOnTarget} />
            <StatBar label="Corners" home={hs.corners} away={as.corners} />
            <StatBar label="Expected Goals (xG)" home={hs.xg} away={as.xg} />
          </div>

          {/* ── Cards row ────────────────────────────────────────────────── */}
          <div className="relative z-20 grid grid-cols-[1fr_auto_1fr] items-center gap-md">
            <div className="flex justify-start">
              <CardPips yellow={hs.yellowCards} red={hs.redCards} align="left" />
            </div>
            <span className="text-center font-condensed text-label uppercase tracking-[0.06em] text-ink-mute">
              Cards
            </span>
            <div className="flex justify-end">
              <CardPips yellow={as.yellowCards} red={as.redCards} align="right" />
            </div>
          </div>
        </>
      ) : (
        <div className="relative z-20 rounded-card glass-chip px-md py-sm text-center font-condensed text-label uppercase tracking-[0.06em] text-ink-faint">
          Live statistics not provided by this data feed
        </div>
      )}

      {/* ── Momentum ─────────────────────────────────────────────────────── */}
      {momentum && momentum.length > 0 ? (
        <div className="relative z-20 flex flex-col gap-sm">
          <Kicker color="blue">Momentum</Kicker>
          <MomentumGraph
            points={momentum}
            homeColor={home.primaryColor}
            awayColor={away.primaryColor}
            className={momentumHeight}
          />
        </div>
      ) : null}

      {/* ── Live commentary summary ──────────────────────────────────────── */}
      {match.commentary ? (
        <div className="relative z-20 flex items-start gap-md rounded-card glass-chip p-md">
          <span
            className={cn("live-dot mt-[6px] shrink-0", !isLive && "opacity-40")}
            aria-hidden
          />
          <p className="font-ui text-body-lg leading-snug text-ink-soft">
            {match.commentary}
          </p>
        </div>
      ) : null}
    </GlassPanel>
  );
}
