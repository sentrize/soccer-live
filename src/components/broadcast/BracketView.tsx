"use client";

import { Fragment } from "react";
import { Trophy, Medal } from "lucide-react";
import type { Bracket, BracketMatch, BracketSlot, MatchStatus } from "@/lib/types";
import { GlassPanel, Kicker, LiveBadge, Flag } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface BracketViewProps {
  bracket: Bracket;
}

const LIVE_STATUSES: ReadonlySet<MatchStatus> = new Set<MatchStatus>([
  "LIVE",
  "HALFTIME",
  "LIVE_2H",
  "EXTRA_TIME",
  "PENALTIES",
]);

function isLive(status: MatchStatus): boolean {
  return LIVE_STATUSES.has(status);
}

function isDecided(status: MatchStatus): boolean {
  return status === "FINISHED";
}

/** One team row inside a tie: flag + code, score and (optional) pens. */
function SlotRow({
  slot,
  live,
  decided,
}: {
  slot: BracketSlot;
  live: boolean;
  decided: boolean;
}) {
  const team = slot.team;
  const isWinner = !!slot.winner;
  const hasScore = slot.score !== undefined;

  return (
    <div
      className={cn(
        "flex items-center gap-sm px-md h-[38px] transition-colors",
        isWinner && decided && "bg-[rgba(214,178,102,0.10)]",
      )}
    >
      {team ? (
        <Flag team={team} size={26} className="shrink-0 shadow-e1" />
      ) : (
        <span className="w-[26px] h-[18px] shrink-0 rounded-[4px] bg-elevated ring-1 ring-[rgba(255,255,255,0.10)]" />
      )}

      <span
        className={cn(
          "font-display font-semibold uppercase tracking-[0.03em] text-[24px] leading-none tabular truncate",
          isWinner && decided ? "text-gold neon-gold" : "text-ink-soft",
          !team && "text-ink-faint",
        )}
      >
        {team ? team.code : "TBD"}
      </span>

      <span className="ml-auto flex items-center gap-sm">
        {slot.penalties !== undefined ? (
          <span
            className={cn(
              "font-stat text-[16px] leading-none tabular",
              isWinner ? "text-gold-glow" : "text-ink-mute",
            )}
          >
            ({slot.penalties})
          </span>
        ) : null}
        <span
          className={cn(
            "font-stat text-[28px] leading-none tabular min-w-[22px] text-right",
            live && "neon-green text-live",
            isWinner && decided ? "text-gold neon-gold" : !live && "text-ink",
          )}
        >
          {hasScore ? slot.score : "–"}
        </span>
      </span>
    </div>
  );
}

/** A single knockout tie card: two team rows, label, and live/status accent. */
function TieCard({
  match,
  emphasis = "default",
}: {
  match: BracketMatch;
  emphasis?: "default" | "final" | "third";
}) {
  const live = isLive(match.status);
  const decided = isDecided(match.status);

  const width =
    emphasis === "final" ? 300 : emphasis === "third" ? 260 : 232;

  return (
    <GlassPanel
      variant={live ? "neon" : "glass"}
      glow={emphasis === "final" ? "gold" : live ? "green" : "none"}
      className={cn(
        "relative overflow-hidden rounded-card border",
        live
          ? "border-[rgba(0,231,143,0.45)] animate-live-pulse"
          : emphasis === "final"
            ? "border-[rgba(214,178,102,0.45)]"
            : "border-[rgba(255,255,255,0.08)]",
      )}
      style={{ width }}
    >
      {/* accent rail */}
      <span
        className={cn(
          "absolute left-0 top-0 h-full w-[3px]",
          live
            ? "bg-live shadow-glow-green"
            : emphasis === "final"
              ? "bg-[image:var(--grad-gold)] shadow-gold-bar"
              : "bg-[rgba(255,255,255,0.08)]",
        )}
        aria-hidden
      />

      <div className="flex items-center justify-between gap-sm px-md pt-sm pb-xs">
        <Kicker
          color={emphasis === "final" ? "gold" : live ? "live" : "mute"}
          className="text-[12px] truncate"
        >
          {match.label}
        </Kicker>
        {live ? (
          <LiveBadge className="scale-[0.82] origin-right" />
        ) : match.status === "SCHEDULED" ? (
          <span className="font-condensed text-[11px] uppercase tracking-[0.08em] text-ink-faint leading-none">
            Upcoming
          </span>
        ) : null}
      </div>

      <div className="pb-xs">
        <SlotRow slot={match.home} live={live} decided={decided} />
        <div className="mx-md h-px bg-[rgba(255,255,255,0.07)]" />
        <SlotRow slot={match.away} live={live} decided={decided} />
      </div>
    </GlassPanel>
  );
}

/** Vertical column of ties for one round, evenly distributed to align connectors. */
function RoundColumn({
  title,
  matches,
  align = "left",
}: {
  title: string;
  matches: BracketMatch[];
  align?: "left" | "right";
}) {
  return (
    <div className="flex flex-col justify-around h-full min-h-full">
      <Kicker
        color="silver"
        className={cn(
          "text-[13px] mb-sm",
          align === "right" ? "text-right pr-md" : "pl-md",
        )}
      >
        {title}
      </Kicker>
      <div className="flex flex-col justify-around flex-1 gap-md">
        {matches.map((m) => (
          <div
            key={m.id}
            className={cn("flex", align === "right" ? "justify-end" : "justify-start")}
          >
            <TieCard match={m} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** SVG bracket connector lines between two adjacent rounds. */
function Connectors({
  count,
  mirror = false,
}: {
  count: number;
  mirror?: boolean;
}) {
  // count = number of ties in the SOURCE (larger) round; pairs collapse to count/2.
  const pairs = Math.floor(count / 2);
  return (
    <svg
      viewBox="0 0 100 1000"
      preserveAspectRatio="none"
      className="h-full w-[56px] shrink-0"
      aria-hidden
    >
      <defs>
        <linearGradient id={`conn-${mirror ? "r" : "l"}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(122,169,255,0.06)" />
          <stop offset="100%" stopColor="rgba(122,169,255,0.32)" />
        </linearGradient>
      </defs>
      {Array.from({ length: pairs }).map((_, i) => {
        const segment = 1000 / count;
        const topY = segment * (i * 2) + segment / 2;
        const botY = segment * (i * 2 + 1) + segment / 2;
        const midY = (topY + botY) / 2;
        const x0 = mirror ? 100 : 0;
        const xMid = 50;
        const x1 = mirror ? 0 : 100;
        return (
          <Fragment key={i}>
            <path
              d={`M ${x0} ${topY} H ${xMid} V ${midY}`}
              fill="none"
              stroke={`url(#conn-${mirror ? "r" : "l"})`}
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={`M ${x0} ${botY} H ${xMid} V ${midY}`}
              fill="none"
              stroke={`url(#conn-${mirror ? "r" : "l"})`}
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={`M ${xMid} ${midY} H ${x1}`}
              fill="none"
              stroke="rgba(122,169,255,0.32)"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
          </Fragment>
        );
      })}
    </svg>
  );
}

/**
 * Knockout bracket tree — R16 → QF → SF → Final (+ 3rd place).
 * Fits inside the 1920×1080 title-safe content band. Presentational only.
 */
export function BracketView({ bracket }: BracketViewProps) {
  const r16 = bracket.roundOf16 ?? [];
  const qf = bracket.quarterFinals ?? [];
  const sf = bracket.semiFinals ?? [];
  const { final, thirdPlace } = bracket;

  return (
    <div className="relative flex h-full w-full flex-col px-safe-x py-as-y">
      {/* faint mesh backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{ backgroundImage: "var(--bg-mesh)" }}
        aria-hidden
      />

      <div className="relative flex items-stretch justify-center gap-xs flex-1 min-h-0">
        {/* Round of 16 */}
        {r16.length > 0 ? (
          <>
            <div className="w-[232px] shrink-0">
              <RoundColumn title="Round of 16" matches={r16} align="left" />
            </div>
            <Connectors count={r16.length} />
          </>
        ) : null}

        {/* Quarter-finals */}
        {qf.length > 0 ? (
          <>
            <div className="w-[232px] shrink-0">
              <RoundColumn title="Quarter-finals" matches={qf} align="left" />
            </div>
            <Connectors count={qf.length} />
          </>
        ) : null}

        {/* Semi-finals */}
        {sf.length > 0 ? (
          <>
            <div className="w-[232px] shrink-0">
              <RoundColumn title="Semi-finals" matches={sf} align="left" />
            </div>
            <Connectors count={sf.length} />
          </>
        ) : null}

        {/* Final + Third place (center spine) */}
        <div className="flex flex-col items-center justify-center gap-xl shrink-0 w-[320px]">
          {final ? (
            <div className="flex flex-col items-center gap-sm">
              <div className="flex items-center gap-sm">
                <Trophy className="h-6 w-6 text-gold neon-gold" aria-hidden />
                <Kicker color="gold" className="text-[16px]">
                  Final
                </Kicker>
                <Trophy className="h-6 w-6 text-gold neon-gold" aria-hidden />
              </div>
              <TieCard match={final} emphasis="final" />
            </div>
          ) : null}

          {thirdPlace ? (
            <div className="flex flex-col items-center gap-sm">
              <div className="flex items-center gap-sm">
                <Medal className="h-4 w-4 text-silver" aria-hidden />
                <Kicker color="silver" className="text-[12px]">
                  Third-place play-off
                </Kicker>
              </div>
              <TieCard match={thirdPlace} emphasis="third" />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
