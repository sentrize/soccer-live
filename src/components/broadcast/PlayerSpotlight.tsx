"use client";

import { useState } from "react";
import { Shirt, Goal, Feather, Star, Flame } from "lucide-react";
import type { Player, Team, PlayerPosition } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GlassPanel, Kicker, Flag, TeamName, AnimatedNumber } from "@/components/ui";

export interface PlayerSpotlightProps {
  player: Player;
  team: Team;
  goals?: number;
  assists?: number;
}

const POSITION_LABEL: Record<PlayerPosition, string> = {
  GK: "Goalkeeper",
  DF: "Defender",
  MF: "Midfielder",
  FW: "Forward",
};

/**
 * Featured player hero. Large name + shirt number, position, team flag/colors,
 * and season stat line (goals / assists / rating). Team primary/secondary colors
 * wash in behind a portrait framed against a dark-glass surface. Cinematic,
 * title-safe. Presentational only — data arrives via props.
 */
export function PlayerSpotlight({ player, team, goals, assists }: PlayerSpotlightProps) {
  const positionLabel = POSITION_LABEL[player.position];
  const hasGoals = typeof goals === "number";
  const hasAssists = typeof assists === "number";
  const hasRating = typeof player.rating === "number";

  return (
    <GlassPanel
      variant="heavy"
      glow="gold"
      className="relative flex h-full w-full items-center gap-2xl overflow-hidden rounded-panel p-2xl"
      style={
        {
          // Team-color wash bleeding in from the portrait edge.
          "--team-primary": team.primaryColor,
          "--team-secondary": team.secondaryColor,
        } as React.CSSProperties
      }
    >
      {/* Team-color wash + vignette flourish */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background: `radial-gradient(120% 120% at 22% 40%, ${team.primaryColor}44 0%, ${team.secondaryColor}22 42%, transparent 70%)`,
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[image:var(--vignette)]"
      />
      {/* Giant ghosted shirt number as backdrop */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-[40px] top-1/2 -translate-y-1/2 select-none font-stat font-black leading-none tabular"
        style={{
          fontSize: 560,
          color: team.primaryColor,
          opacity: 0.1,
        }}
      >
        {player.number}
      </span>

      {/* Portrait */}
      <div className="relative z-10 shrink-0">
        <PlayerPortrait player={player} team={team} />
      </div>

      {/* Identity + stats */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col gap-lg">
        {/* Kicker: nation + position */}
        <div className="flex items-center gap-md">
          <Flag team={team} size={40} />
          <TeamName team={team} variant="full" className="text-h3 text-ink-soft" />
          <span
            aria-hidden
            className="h-[24px] w-[2px] rounded-chip bg-[rgba(255,255,255,0.18)]"
          />
          <Kicker color="gold" className="text-body">
            {positionLabel}
          </Kicker>
        </div>

        {/* Name + number */}
        <div className="flex items-end gap-lg">
          <span
            className="flex h-[92px] w-[92px] shrink-0 items-center justify-center rounded-card font-stat text-display-1 font-black leading-none tabular text-void shadow-e3"
            style={{
              background: `linear-gradient(135deg, ${team.primaryColor} 0%, ${team.secondaryColor} 100%)`,
            }}
          >
            {player.number}
          </span>
          <h1 className="min-w-0 font-display text-display-1 font-bold uppercase leading-[0.92] tracking-[0.01em] text-ink text-scrim neon-gold">
            {player.name}
          </h1>
        </div>

        {/* Season stat line */}
        <div className="mt-sm flex items-stretch gap-lg">
          {hasGoals && (
            <StatCell
              icon={Goal}
              value={goals as number}
              label="Goals"
              tone="gold"
            />
          )}
          {hasAssists && (
            <StatCell
              icon={Feather}
              value={assists as number}
              label="Assists"
              tone="blue"
            />
          )}
          {hasRating && (
            <StatCell
              icon={Star}
              value={player.rating as number}
              decimals={1}
              label="Rating"
              tone="green"
            />
          )}
          {typeof player.age === "number" && (
            <StatCell
              icon={Flame}
              value={player.age}
              label="Age"
              tone="mute"
            />
          )}
        </div>
      </div>
    </GlassPanel>
  );
}

function StatCell({
  icon: Icon,
  value,
  decimals = 0,
  label,
  tone,
}: {
  icon: typeof Goal;
  value: number;
  decimals?: number;
  label: string;
  tone: "gold" | "blue" | "green" | "mute";
}) {
  const toneMap = {
    gold: { text: "text-gold neon-gold", icon: "text-gold", kicker: "gold" as const },
    blue: { text: "text-blue-electric", icon: "text-blue-electric", kicker: "blue" as const },
    green: { text: "text-neon-green", icon: "text-neon-green", kicker: "mute" as const },
    mute: { text: "text-ink", icon: "text-ink-mute", kicker: "mute" as const },
  }[tone];

  return (
    <div className="flex min-w-[132px] flex-col gap-xs rounded-card glass-chip px-lg py-md">
      <span className={cn("flex items-center gap-sm leading-none", toneMap.text)}>
        <Icon className={cn("h-[28px] w-[28px] shrink-0", toneMap.icon)} aria-hidden />
        <AnimatedNumber value={value} decimals={decimals} className="text-stat-lg" />
      </span>
      <Kicker color={toneMap.kicker} className="text-caption">
        {label}
      </Kicker>
    </div>
  );
}

function PlayerPortrait({ player, team }: { player: Player; team: Team }) {
  const [failed, setFailed] = useState(false);
  const size = 320;

  const frame = cn(
    "relative flex items-center justify-center overflow-hidden rounded-panel",
    "ring-2 ring-gold/50 shadow-glow-gold",
  );

  if (player.photo && !failed) {
    return (
      <div className={frame} style={{ width: size, height: size }}>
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
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[40%]"
          style={{
            background: `linear-gradient(to top, ${team.primaryColor}cc, transparent)`,
          }}
        />
      </div>
    );
  }

  // Fallback: flag-tinted crest frame with the position code.
  return (
    <div
      className={frame}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(160deg, ${team.primaryColor} 0%, ${team.secondaryColor} 100%)`,
      }}
    >
      <Flag team={team} size={180} rounded />
      <span
        aria-hidden
        className="absolute bottom-lg font-stat text-stat-lg font-bold uppercase tabular text-void/80"
      >
        {player.position}
      </span>
    </div>
  );
}
