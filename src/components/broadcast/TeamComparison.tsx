"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Swords, Trophy, User, TrendingUp } from "lucide-react";
import type { Team } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  GlassPanel,
  Kicker,
  Flag,
  TeamCrest,
  TeamName,
  FormDots,
  StatBar,
} from "@/components/ui";

/**
 * Optional per-team comparison metrics. The contract types these as `any`;
 * we accept a permissive numeric bag plus the common "extras" the VS screen
 * likes to show (form + friendly labels for the face-to-face rail).
 */
export interface TeamComparisonStats {
  /** Recent form, most recent last. Falls back to nothing if absent. */
  form?: ("W" | "D" | "L")[];
  goalsFor?: number;
  goalsAgainst?: number;
  possession?: number;
  xg?: number;
  cleanSheets?: number;
  wins?: number;
  /** Anything else keyed numerically is ignored by the rail. */
  [key: string]: unknown;
}

export interface TeamComparisonProps {
  home: Team;
  away: Team;
  homeStats?: TeamComparisonStats;
  awayStats?: TeamComparisonStats;
}

/** A face-to-face metric row descriptor, resolved from the stats bags. */
interface MetricSpec {
  label: string;
  unit?: string;
  /** Lower value is "better" (e.g. goals against). */
  invert?: boolean;
  home: number | undefined;
  away: number | undefined;
}

const SPRING = { type: "spring" as const, stiffness: 110, damping: 20 };

/** Numeric coercion that treats anything non-finite as "absent". */
function num(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

/**
 * One team's identity column: color wash from its screen edge, big flag + crest,
 * name, FIFA rank, coach and form. `side` controls which edge the wash and
 * alignment anchor to.
 */
function TeamColumn({
  team,
  stats,
  side,
  reduced,
}: {
  team: Team;
  stats?: TeamComparisonStats;
  side: "left" | "right";
  reduced: boolean;
}) {
  const isLeft = side === "left";
  const color = team.primaryColor || "#F5C044";
  const accent = team.secondaryColor || color;
  const form = stats?.form;

  return (
    <div
      className={cn(
        "relative flex flex-1 flex-col justify-center gap-xl overflow-hidden p-xl",
        isLeft ? "items-start text-left" : "items-end text-right",
      )}
    >
      {/* Team-color wash bleeding in from this column's outer edge. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0"
        initial={reduced ? { opacity: 0.9 } : { opacity: 0, x: isLeft ? -60 : 60 }}
        animate={{ opacity: 0.9, x: 0 }}
        transition={reduced ? { duration: 0.2 } : SPRING}
        style={{
          background: isLeft
            ? `linear-gradient(90deg, ${color}44 0%, ${accent}1f 34%, transparent 78%)`
            : `linear-gradient(270deg, ${color}44 0%, ${accent}1f 34%, transparent 78%)`,
        }}
      />
      {/* Neon rim on the outer edge for the cinematic team-color spine. */}
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 z-0 w-[6px]",
          isLeft ? "left-0" : "right-0",
        )}
        style={{ background: color, boxShadow: `0 0 40px 6px ${color}aa` }}
      />

      {/* Identity block */}
      <div
        className={cn(
          "relative z-10 flex flex-col gap-lg",
          isLeft ? "items-start" : "items-end",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-lg",
            !isLeft && "flex-row-reverse",
          )}
        >
          <Flag team={team} size={120} />
          <TeamCrest team={team} size={96} />
        </div>

        <div className={cn("flex flex-col gap-sm", isLeft ? "items-start" : "items-end")}>
          <TeamName
            team={team}
            variant="full"
            className="text-display-2 leading-none text-ink text-scrim"
          />
          <span className="tabular font-hud text-h3 uppercase tracking-[0.18em] text-ink-mute">
            {team.code}
          </span>
        </div>
      </div>

      {/* Meta: FIFA rank + coach */}
      <div
        className={cn(
          "relative z-10 flex flex-col gap-md",
          isLeft ? "items-start" : "items-end",
        )}
      >
        <MetaChip
          icon={Trophy}
          label="FIFA Rank"
          value={team.fifaRanking !== undefined ? `#${team.fifaRanking}` : "—"}
          side={side}
          accent
        />
        <MetaChip
          icon={User}
          label="Head Coach"
          value={team.coach ?? "—"}
          side={side}
        />
      </div>

      {/* Form */}
      {form && form.length > 0 ? (
        <div
          className={cn(
            "relative z-10 flex flex-col gap-sm",
            isLeft ? "items-start" : "items-end",
          )}
        >
          <Kicker color="mute">Recent Form</Kicker>
          <FormDots form={form} />
        </div>
      ) : null}
    </div>
  );
}

/** A small labelled chip for FIFA rank / coach, edge-aware for alignment. */
function MetaChip({
  icon: Icon,
  label,
  value,
  side,
  accent = false,
}: {
  icon: typeof Trophy;
  label: string;
  value: string;
  side: "left" | "right";
  accent?: boolean;
}) {
  const isLeft = side === "left";
  return (
    <div
      className={cn(
        "glass-chip flex items-center gap-md rounded-card px-lg py-sm",
        !isLeft && "flex-row-reverse",
      )}
    >
      <Icon
        className={cn("h-[24px] w-[24px]", accent ? "text-gold" : "text-blue-electric")}
        aria-hidden
      />
      <div className={cn("flex flex-col", isLeft ? "items-start" : "items-end")}>
        <Kicker color="mute" className="text-caption">
          {label}
        </Kicker>
        <span
          className={cn(
            "font-stat text-h3 leading-none tabular",
            accent ? "text-gold neon-gold" : "text-ink",
          )}
        >
          {value}
        </span>
      </div>
    </div>
  );
}

/**
 * TeamComparison — VS compare screen.
 *
 * Two team identity columns with team-color washes bleeding in from each edge,
 * FIFA rank, coach and form, split by a central "VS" divider. When comparison
 * stats are supplied, a face-to-face metric rail (StatBar) sits beneath.
 *
 * Presentational only — everything arrives via props.
 */
export function TeamComparison({
  home,
  away,
  homeStats,
  awayStats,
}: TeamComparisonProps) {
  const reduced = useReducedMotion() ?? false;

  // Resolve the face-to-face rail from whatever numeric metrics are supplied.
  const metrics: MetricSpec[] = (
    [
      {
        label: "FIFA Ranking",
        invert: true,
        home: home.fifaRanking,
        away: away.fifaRanking,
      },
      {
        label: "Goals For",
        home: num(homeStats?.goalsFor),
        away: num(awayStats?.goalsFor),
      },
      {
        label: "Goals Against",
        invert: true,
        home: num(homeStats?.goalsAgainst),
        away: num(awayStats?.goalsAgainst),
      },
      {
        label: "Avg. Possession",
        unit: "%",
        home: num(homeStats?.possession),
        away: num(awayStats?.possession),
      },
      {
        label: "Expected Goals (xG)",
        home: num(homeStats?.xg),
        away: num(awayStats?.xg),
      },
      {
        label: "Clean Sheets",
        home: num(homeStats?.cleanSheets),
        away: num(awayStats?.cleanSheets),
      },
      {
        label: "Wins",
        home: num(homeStats?.wins),
        away: num(awayStats?.wins),
      },
    ] satisfies MetricSpec[]
  ).filter((m) => m.home !== undefined || m.away !== undefined);

  return (
    <GlassPanel
      variant="heavy"
      className="relative flex h-full w-full flex-col overflow-hidden rounded-panel"
    >
      {/* Heading */}
      <div className="relative z-10 flex items-center justify-center gap-md px-xl pt-xl pb-lg">
        <Kicker color="gold" className="flex items-center gap-sm text-label">
          <Swords className="h-[18px] w-[18px]" aria-hidden />
          Head to Head
        </Kicker>
      </div>

      {/* Two identity columns + central VS */}
      <div className="relative z-10 flex flex-1 items-stretch">
        <TeamColumn team={home} stats={homeStats} side="left" reduced={reduced} />

        {/* Central VS divider */}
        <div className="relative z-20 flex shrink-0 flex-col items-center justify-center px-lg">
          <span
            aria-hidden
            className="absolute inset-y-safe-y left-1/2 w-px -translate-x-1/2 bg-[rgba(255,255,255,0.12)]"
          />
          <motion.div
            className="flex h-[128px] w-[128px] items-center justify-center rounded-full glass-neon shadow-glow-gold"
            initial={reduced ? { opacity: 1 } : { scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={reduced ? { duration: 0.2 } : { ...SPRING, delay: 0.1 }}
          >
            <span className="font-display text-display-1 font-bold uppercase leading-none text-gold neon-gold">
              VS
            </span>
          </motion.div>
        </div>

        <TeamColumn team={away} stats={awayStats} side="right" reduced={reduced} />
      </div>

      {/* Face-to-face metric rail */}
      {metrics.length > 0 ? (
        <div className="relative z-10 flex flex-col gap-md border-t border-[rgba(255,255,255,0.08)] px-2xl py-xl">
          <div className="flex items-center justify-center gap-sm">
            <TrendingUp className="h-[16px] w-[16px] text-blue-electric" aria-hidden />
            <Kicker color="blue">Face to Face</Kicker>
          </div>
          <div className="grid grid-cols-2 gap-x-2xl gap-y-md">
            {metrics.map((m) => (
              <StatBar
                key={m.label}
                label={m.label}
                home={m.home ?? 0}
                away={m.away ?? 0}
                unit={m.unit}
                invert={m.invert}
              />
            ))}
          </div>
        </div>
      ) : null}
    </GlassPanel>
  );
}
