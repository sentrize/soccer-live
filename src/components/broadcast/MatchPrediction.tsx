"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import { TrendingUp, Scale, Sigma } from "lucide-react";
import type { Match } from "@/lib/types";
import { cn, clamp } from "@/lib/utils";
import {
  GlassPanel,
  SectionTitle,
  Kicker,
  Flag,
  TeamCrest,
  TeamName,
  AnimatedNumber,
} from "@/components/ui";

export interface MatchPredictionProps {
  match: Match;
}

const SPRING = { type: "spring" as const, stiffness: 120, damping: 22 };

/**
 * Convert a FIFA ranking into a strength score. Lower rank = stronger, so we
 * invert. Unranked teams fall back to a mid-table 50. The scale is soft (log-ish
 * decay) so the top handful of nations do not completely dwarf everyone else.
 */
function strengthFromRank(rank?: number): number {
  const r = clamp(rank ?? 50, 1, 210);
  // 1 -> ~100, 50 -> ~40, 210 -> ~5. Smooth monotonic decay.
  return 100 / (1 + Math.log2(r));
}

/** Round to one decimal for tidy probability display. */
function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function MatchPrediction({ match }: MatchPredictionProps) {
  const { home, away } = match;

  const model = useMemo(() => {
    const homeStr = strengthFromRank(home.fifaRanking);
    const awayStr = strengthFromRank(away.fifaRanking);

    // Slight home-stage edge on the deciding strength.
    const homeAdj = homeStr * 1.06;
    const awayAdj = awayStr;

    // Base win shares before carving out the draw allocation.
    const total = homeAdj + awayAdj;
    const homeRaw = total > 0 ? homeAdj / total : 0.5;
    const awayRaw = 1 - homeRaw;

    // Draw likelihood rises the closer the two sides are in strength.
    const gap = Math.abs(homeAdj - awayAdj) / (total || 1); // 0 (even) .. 1 (blowout)
    const drawShare = clamp(0.3 - gap * 0.34, 0.05, 0.3);

    const remaining = 1 - drawShare;
    const homeWin = homeRaw * remaining;
    const awayWin = awayRaw * remaining;

    const homePct = round1(homeWin * 100);
    const awayPct = round1(awayWin * 100);
    const drawPct = round1(100 - homePct - awayPct);

    // Predicted scoreline from expected goals: stronger side scores more, and a
    // tighter contest keeps totals lower. Deterministic — no RNG.
    const homeXg = round1(clamp(0.8 + (homeAdj / (total || 1)) * 2.6, 0.3, 3.6));
    const awayXg = round1(clamp(0.8 + (awayAdj / (total || 1)) * 2.6, 0.3, 3.6));
    const predHome = Math.round(homeXg);
    const predAway = Math.round(awayXg);

    const favourite: "home" | "away" | "draw" =
      homePct === awayPct
        ? "draw"
        : homePct > awayPct
          ? "home"
          : "away";

    return {
      homePct,
      drawPct,
      awayPct,
      homeXg,
      awayXg,
      predHome,
      predAway,
      favourite,
    };
  }, [home.fifaRanking, away.fifaRanking]);

  const homeColor = home.primaryColor || "#1E4BD8";
  const awayColor = away.primaryColor || "#7C3AED";

  const segments = [
    { key: "home", pct: model.homePct, color: homeColor },
    { key: "draw", pct: model.drawPct, color: "rgba(255,255,255,0.28)" },
    { key: "away", pct: model.awayPct, color: awayColor },
  ] as const;

  return (
    <GlassPanel
      variant="heavy"
      glow="gold"
      className="flex h-full w-full flex-col gap-xl rounded-panel p-xl"
    >
      <SectionTitle
        title="Match Prediction"
        kicker="Model Forecast"
        icon={TrendingUp}
        accent="gold"
      />

      {/* Team identities flanking the predicted scoreline */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-lg">
        <TeamAside team={home} align="left" />

        <div className="flex flex-col items-center gap-xs">
          <Kicker color="mute">Predicted</Kicker>
          <div className="flex items-center gap-md font-stat text-score leading-none text-ink neon-gold">
            <AnimatedNumber value={model.predHome} className="tabular" />
            <span className="text-ink-faint">-</span>
            <AnimatedNumber value={model.predAway} className="tabular" />
          </div>
        </div>

        <TeamAside team={away} align="right" />
      </div>

      {/* Win / Draw / Win probability split bar */}
      <div className="flex flex-col gap-sm">
        <div className="grid grid-cols-3 items-end">
          <ProbLabel
            label="Home Win"
            pct={model.homePct}
            color={homeColor}
            lead={model.favourite === "home"}
            align="left"
          />
          <ProbLabel
            label="Draw"
            pct={model.drawPct}
            color="#C6CBD8"
            lead={model.favourite === "draw"}
            align="center"
          />
          <ProbLabel
            label="Away Win"
            pct={model.awayPct}
            color={awayColor}
            lead={model.favourite === "away"}
            align="right"
          />
        </div>

        <div className="flex h-[26px] w-full items-stretch gap-[3px]">
          {segments.map((seg, i) => (
            <motion.div
              key={seg.key}
              className={cn(
                "relative h-full overflow-hidden",
                i === 0 && "rounded-l-chip",
                i === segments.length - 1 && "rounded-r-chip",
              )}
              style={{
                flexGrow: Math.max(seg.pct, 0.0001),
                flexBasis: 0,
                background: seg.color,
                boxShadow:
                  seg.key === model.favourite
                    ? "0 0 14px rgba(212,175,55,0.35)"
                    : undefined,
              }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ ...SPRING, delay: i * 0.05 }}
            >
              <span
                className="pointer-events-none absolute inset-0 origin-left"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(255,255,255,0.22), rgba(255,255,255,0))",
                }}
                aria-hidden
              />
            </motion.div>
          ))}
        </div>
      </div>

      {/* Expected-goals note */}
      <div className="mt-auto flex items-center justify-between gap-lg rounded-card glass-chip px-lg py-md">
        <div className="flex items-center gap-sm">
          <Sigma className="h-[26px] w-[26px] text-gold" aria-hidden />
          <div className="flex flex-col">
            <Kicker color="gold">Expected Goals</Kicker>
            <span className="font-condensed text-caption uppercase tracking-[0.06em] text-ink-mute">
              Model xG projection
            </span>
          </div>
        </div>

        <div className="flex items-center gap-lg font-stat text-stat-lg tabular text-ink-soft">
          <div className="flex items-center gap-sm">
            <TeamName team={home} variant="code" className="text-stat text-ink-mute" />
            <span className="text-ink neon-gold">
              <AnimatedNumber value={model.homeXg} decimals={1} />
            </span>
          </div>
          <span className="text-ink-faint">xG</span>
          <div className="flex items-center gap-sm">
            <span className="text-ink neon-gold">
              <AnimatedNumber value={model.awayXg} decimals={1} />
            </span>
            <TeamName team={away} variant="code" className="text-stat text-ink-mute" />
          </div>
        </div>
      </div>

      {/* Model key */}
      <div className="flex items-center justify-center gap-lg">
        <KeyChip icon={Scale} label="Ranking-weighted • home edge applied" />
        <span className="font-condensed text-caption uppercase tracking-[0.08em] text-ink-faint tabular">
          {rankLabel(home)} vs {rankLabel(away)}
        </span>
      </div>
    </GlassPanel>
  );
}

function rankLabel(team: Match["home"]): string {
  return team.fifaRanking ? `#${team.fifaRanking}` : "Unranked";
}

function TeamAside({
  team,
  align,
}: {
  team: Match["home"];
  align: "left" | "right";
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-md",
        align === "right" ? "flex-row-reverse text-right" : "text-left",
      )}
    >
      <TeamCrest team={team} size={64} />
      <div
        className={cn(
          "flex flex-col gap-xs",
          align === "right" ? "items-end" : "items-start",
        )}
      >
        <div className="flex items-center gap-sm">
          <Flag team={team} size={30} />
          <TeamName team={team} variant="code" className="text-h3" />
        </div>
        <span className="font-condensed text-caption uppercase tracking-[0.06em] text-ink-mute tabular">
          FIFA {rankLabel(team)}
        </span>
      </div>
    </div>
  );
}

function ProbLabel({
  label,
  pct,
  color,
  lead,
  align,
}: {
  label: string;
  pct: number;
  color: string;
  lead: boolean;
  align: "left" | "center" | "right";
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-[2px]",
        align === "left" && "items-start",
        align === "center" && "items-center",
        align === "right" && "items-end",
      )}
    >
      <div className="flex items-center gap-sm">
        <span
          className="inline-block h-[10px] w-[10px] rounded-full"
          style={{ background: color, boxShadow: `0 0 8px ${color}` }}
          aria-hidden
        />
        <span className="font-condensed text-label uppercase tracking-[0.06em] text-ink-mute">
          {label}
        </span>
      </div>
      <span
        className={cn(
          "font-stat text-stat-lg tabular leading-none",
          lead ? "text-ink neon-gold" : "text-ink-soft",
        )}
      >
        <AnimatedNumber value={pct} decimals={1} />
        <span className="text-caption text-ink-faint">%</span>
      </span>
    </div>
  );
}

function KeyChip({
  icon: Icon,
  label,
}: {
  icon: typeof Scale;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-sm rounded-chip glass-chip px-md py-xs">
      <Icon className="h-[18px] w-[18px] text-blue-electric" aria-hidden />
      <span className="font-condensed text-caption uppercase tracking-[0.06em] text-ink-mute">
        {label}
      </span>
    </span>
  );
}
