"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Activity, Crosshair, Flag as FlagIcon, Square, Target, Zap } from "lucide-react";
import type { Match, MatchStatus, TeamMatchStats } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  GlassPanel,
  Kicker,
  SectionTitle,
  Flag,
  LiveBadge,
  RadialGauge,
  PossessionBar,
  StatBar,
  MomentumGraph,
  AnimatedNumber,
} from "@/components/ui";

export interface StatsSpotlightProps {
  match: Match;
}

const LIVE_STATUSES: MatchStatus[] = ["LIVE", "LIVE_2H", "EXTRA_TIME", "PENALTIES"];

/** Human-readable clock/status label for the timer chip. */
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
    case "POSTPONED":
      return "PP";
    case "SUSPENDED":
      return "SUSP";
    default:
      return `${match.minute}'`;
  }
}

/** A safe empty stat line so the view renders even without a `stats` payload. */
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

const SPRING = { type: "spring" as const, stiffness: 90, damping: 20 };

/** Card-count pip cluster (yellow / red) for one team. */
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
    return <span className="text-body text-ink-faint">—</span>;
  }
  return (
    <span className={cn("inline-flex items-center gap-md", align === "right" && "flex-row-reverse")}>
      {yellow > 0 ? (
        <span className="inline-flex items-center gap-xs">
          <Square className="h-[22px] w-[22px] fill-card-yellow text-card-yellow" aria-hidden />
          <span className="tabular font-stat text-h3 text-ink-soft">{yellow}</span>
        </span>
      ) : null}
      {red > 0 ? (
        <span className="inline-flex items-center gap-xs">
          <Square className="h-[22px] w-[22px] fill-danger text-danger" aria-hidden />
          <span className="tabular font-stat text-h3 text-ink-soft">{red}</span>
        </span>
      ) : null}
    </span>
  );
}

/** Big xG readout for one side, colored + neon when it leads. */
function XgReadout({
  value,
  leads,
  align,
}: {
  value: number;
  leads: boolean;
  align: "left" | "right";
}) {
  return (
    <div className={cn("flex flex-col", align === "right" ? "items-end" : "items-start")}>
      <span
        className={cn(
          "font-stat font-bold leading-none tabular text-display-2",
          leads ? "text-gold neon-gold" : "text-ink-soft",
        )}
      >
        <AnimatedNumber value={value} decimals={2} />
      </span>
      <Kicker color="mute" className="mt-xs">
        Expected Goals
      </Kicker>
    </div>
  );
}

/**
 * StatsSpotlight — a big, cinematic single-match statistics stage.
 *
 * Presentational: everything arrives via `match`. Fills a large slab of the
 * 1920×1080 stage with a giant possession gauge flanked by dual radial rings,
 * center-meeting comparison bars (shots / on-target / corners / fouls), a
 * head-to-head xG comparison, a wide momentum wave, and a card summary.
 */
export function StatsSpotlight({ match }: StatsSpotlightProps) {
  const reduced = useReducedMotion();

  const { home, away, stats, momentum } = match;
  const hs = stats?.home ?? EMPTY_STATS;
  const as = stats?.away ?? EMPTY_STATS;

  const isLive = LIVE_STATUSES.includes(match.status);

  // Possession normalized so the two rings + bar always read as a 100% split.
  const possTotal = hs.possession + as.possession;
  const homePoss = possTotal > 0 ? Math.round((hs.possession / possTotal) * 100) : 50;
  const awayPoss = 100 - homePoss;

  const homeColor = home.primaryColor || "#38BDF8";
  const awayColor = away.primaryColor || "#C084FC";

  const homeXgLeads = hs.xg > as.xg;
  const awayXgLeads = as.xg > hs.xg;

  return (
    <GlassPanel
      variant="heavy"
      className="relative flex h-full w-full flex-col gap-xl overflow-hidden rounded-panel p-2xl"
    >
      {/* Ambient team-color wash bleeding in from the two edges. */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 opacity-25 blur-3xl"
        style={{ background: `radial-gradient(60% 80% at 0% 50%, ${homeColor}, transparent)` }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-1/3 opacity-25 blur-3xl"
        style={{ background: `radial-gradient(60% 80% at 100% 50%, ${awayColor}, transparent)` }}
        aria-hidden
      />

      {/* ── Header: title · teams · status chip ──────────────────────────── */}
      <div className="relative z-10 flex items-center justify-between gap-lg">
        <SectionTitle title="Match Stats" kicker={match.competition} accent="gold" />

        <div className="flex shrink-0 items-center gap-lg">
          <div className="flex items-center gap-sm">
            <Flag team={home} size={44} rounded className="shrink-0" />
            <span className="font-display text-h2 uppercase leading-none text-ink-soft">
              {home.code}
            </span>
          </div>
          <span className="font-condensed text-label uppercase tracking-[0.12em] text-ink-faint">
            v
          </span>
          <div className="flex items-center gap-sm">
            <span className="font-display text-h2 uppercase leading-none text-ink-soft">
              {away.code}
            </span>
            <Flag team={away} size={44} rounded className="shrink-0" />
          </div>
          {isLive ? (
            <LiveBadge minute={statusLabel(match)} />
          ) : (
            <span className="glass-chip inline-flex items-center gap-sm px-md py-xs font-condensed text-label uppercase tracking-[0.08em] leading-none">
              <span className="tabular font-stat text-ink-soft">{statusLabel(match)}</span>
            </span>
          )}
        </div>
      </div>

      {/* ── Possession centrepiece: dual rings around a big split bar ────── */}
      <div className="relative z-10 grid grid-cols-[auto_1fr_auto] items-center gap-2xl">
        <motion.div
          initial={reduced ? false : { opacity: 0, x: -24, scale: 0.9 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={SPRING}
          className="flex flex-col items-center"
        >
          <RadialGauge value={homePoss} max={100} unit="%" size={188} color={homeColor} />
          <span className="mt-sm truncate font-display text-h3 uppercase text-ink-soft">
            {home.code}
          </span>
        </motion.div>

        <div className="flex flex-col gap-md">
          <div className="flex items-center justify-center gap-sm">
            <Activity className="h-[22px] w-[22px] text-gold" aria-hidden />
            <Kicker color="gold">Possession</Kicker>
          </div>
          <PossessionBar
            home={hs.possession}
            away={as.possession}
            homeTeam={home}
            awayTeam={away}
          />
        </div>

        <motion.div
          initial={reduced ? false : { opacity: 0, x: 24, scale: 0.9 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          transition={SPRING}
          className="flex flex-col items-center"
        >
          <RadialGauge value={awayPoss} max={100} unit="%" size={188} color={awayColor} />
          <span className="mt-sm truncate font-display text-h3 uppercase text-ink-soft">
            {away.code}
          </span>
        </motion.div>
      </div>

      {/* ── Comparison bars + xG head-to-head ────────────────────────────── */}
      <div className="relative z-10 grid flex-1 grid-cols-[1.4fr_1fr] items-stretch gap-2xl">
        {/* Left: shots / on-target / corners / fouls */}
        <div className="flex flex-col justify-center gap-lg">
          <div className="flex items-center gap-sm">
            <Crosshair className="h-[20px] w-[20px] text-blue-electric" aria-hidden />
            <Kicker color="blue">Head to Head</Kicker>
          </div>
          <StatBar label="Shots" home={hs.shots} away={as.shots} />
          <StatBar label="Shots on Target" home={hs.shotsOnTarget} away={as.shotsOnTarget} />
          <StatBar label="Corners" home={hs.corners} away={as.corners} />
          <StatBar label="Fouls" home={hs.fouls} away={as.fouls} invert />
        </div>

        {/* Right: giant xG comparison panel */}
        <GlassPanel
          variant="neon"
          glow="gold"
          className="flex flex-col justify-center gap-lg rounded-card p-xl"
        >
          <div className="flex items-center gap-sm">
            <Target className="h-[20px] w-[20px] text-gold" aria-hidden />
            <Kicker color="gold">xG Comparison</Kicker>
          </div>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-lg">
            <XgReadout value={hs.xg} leads={homeXgLeads} align="left" />
            <Zap className="h-[28px] w-[28px] text-ink-faint" aria-hidden />
            <XgReadout value={as.xg} leads={awayXgLeads} align="right" />
          </div>
          {/* Proportional xG split track. */}
          <XgTrack home={hs.xg} away={as.xg} homeColor={homeColor} awayColor={awayColor} />
        </GlassPanel>
      </div>

      {/* ── Momentum wave ────────────────────────────────────────────────── */}
      {momentum && momentum.length > 0 ? (
        <div className="relative z-10 flex flex-col gap-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-sm">
              <Activity className="h-[18px] w-[18px] text-blue-electric" aria-hidden />
              <Kicker color="blue">Momentum</Kicker>
            </div>
            <div className="flex items-center gap-lg font-condensed text-label uppercase tracking-[0.06em] text-ink-mute">
              <span className="flex items-center gap-xs">
                <span className="h-[10px] w-[10px] rounded-full" style={{ background: homeColor }} aria-hidden />
                {home.code}
              </span>
              <span className="flex items-center gap-xs">
                <span className="h-[10px] w-[10px] rounded-full" style={{ background: awayColor }} aria-hidden />
                {away.code}
              </span>
            </div>
          </div>
          <MomentumGraph
            points={momentum}
            homeColor={homeColor}
            awayColor={awayColor}
            className="h-[128px]"
          />
        </div>
      ) : null}

      {/* ── Cards summary ────────────────────────────────────────────────── */}
      <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-lg">
        <div className="flex justify-start">
          <CardPips yellow={hs.yellowCards} red={hs.redCards} align="left" />
        </div>
        <span className="flex items-center gap-sm text-center font-condensed text-label uppercase tracking-[0.06em] text-ink-mute">
          <FlagIcon className="h-[16px] w-[16px]" aria-hidden />
          Cards
        </span>
        <div className="flex justify-end">
          <CardPips yellow={as.yellowCards} red={as.redCards} align="right" />
        </div>
      </div>
    </GlassPanel>
  );
}

/** A proportional two-segment xG track (home vs away) with team colors. */
function XgTrack({
  home,
  away,
  homeColor,
  awayColor,
}: {
  home: number;
  away: number;
  homeColor: string;
  awayColor: string;
}) {
  const total = home + away;
  const homePct = total > 0 ? (home / total) * 100 : 50;
  const awayPct = 100 - homePct;
  return (
    <div className="flex h-[12px] w-full overflow-hidden rounded-chip bg-[rgba(255,255,255,0.06)]">
      <motion.div
        className="h-full origin-left"
        style={{ flex: `${homePct} 0 0%`, background: homeColor }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ type: "spring", stiffness: 110, damping: 22 }}
      />
      <motion.div
        className="h-full origin-right"
        style={{ flex: `${awayPct} 0 0%`, background: awayColor }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ type: "spring", stiffness: 110, damping: 22 }}
      />
    </div>
  );
}
