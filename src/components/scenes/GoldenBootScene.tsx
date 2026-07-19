"use client";

import { useMemo, useState } from "react";
import { Trophy, Goal, Feather, Zap, Crown } from "lucide-react";
import type { ScorerLeader } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTopScorers } from "@/lib/data/hooks";
import {
  Kicker,
  Flag,
  TeamName,
  AnimatedNumber,
  StaggerReveal,
  StaggerItem,
} from "@/components/ui";

/**
 * GoldenBootScene — the dramatic Golden Boot race.
 *
 * Fills the content band between the 96px header and 72px ticker. Shows the
 * top ~6 scorers as horizontal bars scaled to their goal count, with the
 * runaway leader lifted into a cinematic gold hero card on the left and the
 * chasing pack stacked as animated race bars on the right.
 *
 * Data arrives from `useTopScorers()` (may be empty on the first frame) —
 * we guard for that with a tasteful empty state and never crash.
 */
export default function GoldenBootScene() {
  const scorers = useTopScorers();

  // Top 6 racers. `useMemo` so slicing doesn't churn on unrelated re-renders.
  const racers = useMemo(() => scorers.slice(0, 6), [scorers]);
  const leader = racers[0];
  const chasers = racers.slice(1);

  // The leader's goal tally sets the 100% bar length; guard against 0/empty.
  const maxGoals = leader?.goals ?? 0;

  if (!leader || maxGoals <= 0) {
    return (
      <div className="flex h-full w-full items-center justify-center px-[96px] py-[24px]">
        <div className="glass-heavy flex flex-col items-center gap-lg rounded-panel px-3xl py-3xl text-center">
          <Trophy
            className="h-[72px] w-[72px] text-gold opacity-70"
            aria-hidden
          />
          <div className="flex flex-col gap-sm">
            <Kicker color="gold">Golden Boot Race</Kicker>
            <p className="font-display text-display-2 uppercase leading-none text-ink-soft">
              Awaiting First Goals
            </p>
            <p className="font-ui text-body-lg text-ink-mute">
              The race for the top scorer begins at kickoff.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden px-[96px] py-[24px]">
      {/* Ambient gold spotlight behind the whole race. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[image:var(--glow-gold-r,radial-gradient(circle_at_50%_50%,rgba(255,201,51,0.30)_0%,transparent_70%))] opacity-60"
        style={{
          background:
            "radial-gradient(ellipse 70% 90% at 20% 40%, rgba(255,201,51,0.22) 0%, transparent 70%)",
        }}
      />

      <StaggerReveal
        className="relative flex h-full flex-col gap-lg"
        stagger={0.08}
      >
        {/* Header row */}
        <StaggerItem>
          <div className="flex items-end justify-between gap-lg">
            <div className="flex items-center gap-lg">
              <span className="flex h-[64px] w-[64px] items-center justify-center rounded-panel bg-[image:var(--grad-gold,linear-gradient(135deg,#FFDE7A_0%,#FFC933_45%,#E0A017_100%))] shadow-glow-gold">
                <Trophy className="h-[38px] w-[38px] text-[#3a2600]" aria-hidden />
              </span>
              <div className="flex flex-col gap-xs">
                <Kicker color="gold">The Race For Gold</Kicker>
                <h1 className="font-display text-display-1 uppercase leading-none tracking-[-0.01em] text-ink neon-gold">
                  Golden Boot
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-md">
              <Kicker color="mute" className="text-caption">
                Top Scorers
              </Kicker>
              <span className="glass-chip flex items-center gap-sm rounded-chip px-md py-sm">
                <Zap className="h-[20px] w-[20px] text-gold" aria-hidden />
                <span className="font-stat tabular text-stat text-ink-soft">
                  {racers.length}
                </span>
                <span className="font-condensed text-label uppercase tracking-[0.08em] text-ink-mute">
                  Contenders
                </span>
              </span>
            </div>
          </div>
        </StaggerItem>

        {/* Main race: hero leader (left) + chasing pack bars (right) */}
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,7fr)_minmax(0,11fr)] gap-lg">
          {/* #1 HERO */}
          <StaggerItem className="min-h-0">
            <LeaderHero scorer={leader} />
          </StaggerItem>

          {/* Chasing pack */}
          <StaggerItem className="min-h-0">
            <div className="glass-heavy flex h-full flex-col gap-md rounded-panel p-xl">
              <div className="flex items-center justify-between">
                <Kicker color="silver">The Chasing Pack</Kicker>
                <Kicker color="mute" className="text-caption">
                  Goals
                </Kicker>
              </div>

              <StaggerReveal
                className="flex min-h-0 flex-1 flex-col justify-between gap-sm"
                stagger={0.07}
              >
                {chasers.map((s) => (
                  <StaggerItem key={s.player.id} className="min-h-0 flex-1">
                    <RaceBar scorer={s} maxGoals={maxGoals} />
                  </StaggerItem>
                ))}
              </StaggerReveal>
            </div>
          </StaggerItem>
        </div>
      </StaggerReveal>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* #1 hero card                                                               */
/* -------------------------------------------------------------------------- */

function LeaderHero({ scorer }: { scorer: ScorerLeader }) {
  const { player, team, goals, assists, penalties } = scorer;

  return (
    <div className="glass-neon relative flex h-full flex-col overflow-hidden rounded-panel p-xl shadow-glow-gold">
      {/* Warm gold wash from the top. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 90% 60% at 50% 0%, rgba(255,201,51,0.28) 0%, transparent 65%)",
        }}
      />
      {/* Left gold accent bar. */}
      <span
        aria-hidden
        className="absolute inset-y-xl left-0 w-[5px] rounded-chip bg-gold shadow-gold-bar"
      />

      <div className="relative flex items-center gap-md">
        <Crown className="h-[30px] w-[30px] text-gold" aria-hidden />
        <Kicker color="gold">Golden Boot Leader</Kicker>
      </div>

      <div className="relative flex flex-1 items-center gap-xl">
        <HeroAvatar scorer={scorer} />

        <div className="flex min-w-0 flex-1 flex-col gap-md">
          <div className="flex min-w-0 flex-col gap-sm">
            <span className="flex items-center gap-sm">
              <Flag team={team} size={34} />
              <TeamName
                team={team}
                variant="short"
                className="text-h3 text-ink-mute"
              />
              {player.number ? (
                <span className="font-stat tabular text-body text-ink-faint">
                  #{player.number}
                </span>
              ) : null}
            </span>
            <h2 className="truncate font-display text-display-2 font-semibold uppercase leading-none tracking-[-0.01em] text-ink neon-gold">
              {player.name}
            </h2>
          </div>

          {/* Giant goal count */}
          <div className="flex items-end gap-md">
            <span className="flex items-baseline gap-md leading-none">
              <Goal
                className="h-[52px] w-[52px] shrink-0 self-center text-gold"
                aria-hidden
              />
              <AnimatedNumber
                value={goals}
                className="text-score-hero text-gold neon-gold"
              />
            </span>
            <span className="mb-sm font-condensed text-h3 uppercase tracking-[0.06em] text-gold-glow">
              Goals
            </span>
          </div>

          {/* Secondary stat chips */}
          <div className="flex flex-wrap items-center gap-sm">
            <StatChip
              icon={Feather}
              value={assists}
              label="Assists"
              tone="blue"
            />
            <StatChip
              icon={Goal}
              value={penalties}
              label="Penalties"
              tone="mute"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function HeroAvatar({ scorer }: { scorer: ScorerLeader }) {
  const { player, team } = scorer;
  const [failed, setFailed] = useState(false);
  const size = 220;

  const frame =
    "relative shrink-0 overflow-hidden rounded-panel ring-2 ring-gold shadow-glow-gold";

  if (player.photo && !failed) {
    return (
      <span className={frame} style={{ width: size, height: size }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={player.photo}
          alt={player.name}
          width={size}
          height={size}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-1/2 bg-[linear-gradient(180deg,transparent_0%,rgba(5,6,13,0.55)_100%)]"
        />
      </span>
    );
  }

  // Fallback: giant flag framed in gold.
  return (
    <span
      className={cn(frame, "flex items-center justify-center glass-chip")}
      style={{ width: size, height: size }}
      aria-label={team.name}
    >
      <Flag team={team} size={Math.round(size * 0.7)} rounded={false} />
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Chasing-pack race bar                                                      */
/* -------------------------------------------------------------------------- */

function RaceBar({
  scorer,
  maxGoals,
}: {
  scorer: ScorerLeader;
  maxGoals: number;
}) {
  const { rank, player, team, goals, assists } = scorer;
  // Keep a visible minimum so a 1-goal chaser still reads as a bar.
  const pct = Math.max(8, Math.round((goals / maxGoals) * 100));

  return (
    <div className="glass-chip flex h-full items-center gap-md rounded-card px-md py-sm">
      {/* Rank medallion */}
      <span
        className={cn(
          "flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full font-stat tabular text-stat leading-none",
          rank === 2 && "bg-silver/15 text-silver ring-1 ring-silver/40",
          rank === 3 && "bg-[#cd7f32]/15 text-[#e6a15a] ring-1 ring-[#cd7f32]/40",
          rank > 3 && "bg-white/5 text-ink-mute ring-1 ring-[rgba(255,255,255,0.12)]",
        )}
      >
        {rank}
      </span>

      {/* Player + bar */}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-xs">
        <div className="flex min-w-0 items-center gap-sm">
          <Flag team={team} size={24} />
          <span className="truncate font-display text-h3 font-semibold uppercase leading-none tracking-[0.01em] text-ink-soft">
            {player.name}
          </span>
          <TeamName
            team={team}
            variant="code"
            className="text-label text-ink-faint"
          />
          {assists > 0 && (
            <span className="flex items-center gap-[4px] font-stat tabular text-caption text-ink-faint">
              <Feather className="h-[14px] w-[14px] text-blue-electric" aria-hidden />
              {assists}
            </span>
          )}
        </div>

        {/* The race track */}
        <div className="relative h-[14px] w-full overflow-hidden rounded-chip bg-[rgba(255,255,255,0.06)]">
          <div
            className="h-full origin-left rounded-chip bg-[image:var(--grad-gold,linear-gradient(135deg,#FFDE7A_0%,#FFC933_45%,#E0A017_100%))] shadow-gold-bar transition-[width] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Goal count */}
      <div className="flex w-[92px] shrink-0 items-center justify-end gap-sm">
        <Goal className="h-[22px] w-[22px] shrink-0 text-gold" aria-hidden />
        <AnimatedNumber
          value={goals}
          className="text-stat-lg font-stat leading-none text-ink"
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Small stat chip                                                            */
/* -------------------------------------------------------------------------- */

function StatChip({
  icon: Icon,
  value,
  label,
  tone,
}: {
  icon: typeof Feather;
  value: number;
  label: string;
  tone: "blue" | "mute";
}) {
  return (
    <span className="glass-chip flex items-center gap-sm rounded-chip px-md py-sm">
      <Icon
        className={cn(
          "h-[20px] w-[20px]",
          tone === "blue" ? "text-blue-electric" : "text-ink-mute",
        )}
        aria-hidden
      />
      <span className="font-stat tabular text-stat leading-none text-ink-soft">
        {value}
      </span>
      <span className="font-condensed text-label uppercase tracking-[0.08em] text-ink-mute">
        {label}
      </span>
    </span>
  );
}
