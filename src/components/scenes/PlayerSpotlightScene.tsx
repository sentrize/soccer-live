"use client";

import { useMemo } from "react";
import { Crown, Goal, Feather, Target, Timer, Trophy, User } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ScorerLeader } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTopScorers } from "@/lib/data/hooks";
import { Kicker, AnimatedNumber, StaggerReveal, StaggerItem } from "@/components/ui";
import { PlayerSpotlight } from "@/components/broadcast/PlayerSpotlight";

/**
 * PlayerSpotlightScene — cinematic hero for the current Golden Boot leader.
 *
 * Fills the content band between the 96px header and 72px ticker. The current
 * top scorer (`useTopScorers()[0]`) is lifted into a full-width PlayerSpotlight
 * hero (team colors washing in behind the portrait) with a season-stat strip
 * underneath (goals / assists / penalties / minutes-per-goal / rank).
 *
 * `useTopScorers()` may be empty on the first frame — we guard for that with a
 * tasteful empty state and never crash.
 */
export default function PlayerSpotlightScene() {
  const scorers = useTopScorers();

  // The Golden Boot leader is the top scorer. Guard the empty/first frame.
  const leader = scorers[0];

  // Derive the season-stat cards from the leader (stable across re-renders).
  const stats = useMemo<StatDatum[] | null>(() => {
    if (!leader) return null;
    const { goals, assists, penalties, minutes } = leader;
    const minutesPerGoal = goals > 0 ? Math.round(minutes / goals) : 0;
    return [
      { icon: Goal, label: "Goals", value: goals, tone: "gold" },
      { icon: Feather, label: "Assists", value: assists, tone: "blue" },
      { icon: Target, label: "Penalties", value: penalties, tone: "purple" },
      { icon: Timer, label: "Mins / Goal", value: minutesPerGoal, tone: "green" },
    ];
  }, [leader]);

  if (!leader) {
    return (
      <div className="flex h-full w-full items-center justify-center px-[96px] py-[24px]">
        <div className="glass-heavy flex flex-col items-center gap-lg rounded-panel px-3xl py-3xl text-center">
          <User className="h-[72px] w-[72px] text-gold opacity-70" aria-hidden />
          <div className="flex flex-col gap-sm">
            <Kicker color="gold">Player Spotlight</Kicker>
            <p className="font-display text-display-2 uppercase leading-none text-ink-soft">
              Awaiting First Goals
            </p>
            <p className="font-ui text-body-lg text-ink-mute">
              The Golden Boot leader takes the spotlight after kickoff.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const { player, team, goals, assists } = leader;

  return (
    <div className="relative h-full w-full overflow-hidden px-[96px] py-[24px]">
      {/* Ambient gold spotlight behind the hero. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            "radial-gradient(ellipse 70% 90% at 28% 35%, rgba(255,201,51,0.20) 0%, transparent 68%)",
        }}
      />

      <StaggerReveal className="relative flex h-full flex-col gap-lg" stagger={0.08}>
        {/* Scene title row */}
        <StaggerItem>
          <div className="flex items-end justify-between gap-lg">
            <div className="flex items-center gap-lg">
              <span className="flex h-[64px] w-[64px] items-center justify-center rounded-panel bg-[image:var(--grad-gold,linear-gradient(135deg,#FFDE7A_0%,#FFC933_45%,#E0A017_100%))] shadow-glow-gold">
                <Crown className="h-[36px] w-[36px] text-[#3a2600]" aria-hidden />
              </span>
              <div className="flex flex-col gap-xs">
                <Kicker color="gold">Golden Boot Leader</Kicker>
                <h1 className="font-display text-display-1 uppercase leading-none tracking-[-0.01em] text-ink neon-gold">
                  Player Spotlight
                </h1>
              </div>
            </div>

            <span className="glass-chip flex items-center gap-sm rounded-chip px-md py-sm">
              <Trophy className="h-[22px] w-[22px] text-gold" aria-hidden />
              <span className="font-stat tabular text-stat leading-none text-ink">#{leader.rank}</span>
              <span className="font-condensed text-label uppercase tracking-[0.08em] text-ink-mute">
                On The Charts
              </span>
            </span>
          </div>
        </StaggerItem>

        {/* Hero: PlayerSpotlight fills the bulk of the band. */}
        <StaggerItem className="min-h-0 flex-1">
          <PlayerSpotlight player={player} team={team} goals={goals} assists={assists} />
        </StaggerItem>

        {/* Season-stat strip */}
        {stats && (
          <StaggerItem>
            <StaggerReveal
              className="grid grid-cols-4 gap-lg"
              stagger={0.06}
            >
              {stats.map((s) => (
                <StaggerItem key={s.label}>
                  <SeasonStatCard {...s} />
                </StaggerItem>
              ))}
            </StaggerReveal>
          </StaggerItem>
        )}
      </StaggerReveal>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Season-stat card                                                           */
/* -------------------------------------------------------------------------- */

type Tone = "gold" | "blue" | "purple" | "green";

interface StatDatum {
  icon: LucideIcon;
  label: string;
  value: number;
  tone: Tone;
}

const TONE_MAP: Record<Tone, { icon: string; value: string; kicker: "gold" | "blue" | "silver" | "mute" }> = {
  gold: { icon: "text-gold", value: "text-gold neon-gold", kicker: "gold" },
  blue: { icon: "text-blue-electric", value: "text-ink", kicker: "blue" },
  purple: { icon: "text-purple-neon", value: "text-ink", kicker: "silver" },
  green: { icon: "text-green", value: "text-ink", kicker: "mute" },
};

function SeasonStatCard({ icon: Icon, label, value, tone }: StatDatum) {
  const t = TONE_MAP[tone];
  return (
    <div className="glass flex items-center gap-lg rounded-card px-xl py-lg">
      <span
        className={cn(
          "flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-card bg-[rgba(255,255,255,0.05)] ring-1 ring-[rgba(255,255,255,0.10)]",
        )}
      >
        <Icon className={cn("h-[30px] w-[30px]", t.icon)} aria-hidden />
      </span>
      <div className="flex min-w-0 flex-col gap-xs">
        <AnimatedNumber
          value={value}
          className={cn("text-stat-lg font-stat leading-none", t.value)}
        />
        <Kicker color={t.kicker} className="text-caption">
          {label}
        </Kicker>
      </div>
    </div>
  );
}
