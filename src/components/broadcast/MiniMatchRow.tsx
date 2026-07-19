"use client";

import { CheckCircle2, Clock, PauseCircle, Timer } from "lucide-react";
import type { Match, MatchStatus } from "@/lib/types";
import { cn, pad2 } from "@/lib/utils";
import { Flag, LiveBadge, TeamName } from "@/components/ui";

export interface MiniMatchRowProps {
  match: Match;
  className?: string;
}

/** Format an ISO kickoff into a stage-safe HH:MM (UTC) time label. */
function kickoffTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

const LIVE_STATES: ReadonlySet<MatchStatus> = new Set([
  "LIVE",
  "LIVE_2H",
  "HALFTIME",
  "EXTRA_TIME",
  "PENALTIES",
]);

/**
 * One-line fixture/result row for lists (today's matches, finished results).
 * Left: kickoff time (scheduled) or live minute icon. Center: home code+flag,
 * score/vs, away flag+code. Right: status chip. Presentational — props only.
 */
export function MiniMatchRow({ match, className }: MiniMatchRowProps) {
  const { status, home, away, score, minute } = match;
  const isLive = LIVE_STATES.has(status);
  const isFinished = status === "FINISHED";
  const isScheduled = status === "SCHEDULED";
  const hasScore = isLive || isFinished;

  const homeWon = isFinished && score.home > score.away;
  const awayWon = isFinished && score.away > score.home;

  return (
    <div
      className={cn(
        "glass-chip group flex h-[52px] items-center gap-md rounded-chip px-md",
        "transition-colors duration-200 hover:bg-[rgba(255,255,255,0.05)]",
        isLive && "ring-1 ring-[rgba(0,255,133,0.22)]",
        className,
      )}
    >
      {/* Leading time / minute cell */}
      <div className="flex w-[64px] shrink-0 items-center gap-xs">
        {isScheduled ? (
          <>
            <Clock className="h-4 w-4 text-ink-faint" aria-hidden />
            <span className="tabular font-stat text-body text-ink-soft">
              {kickoffTime(match.kickoff)}
            </span>
          </>
        ) : isLive ? (
          <>
            <Timer className="h-4 w-4 text-live" aria-hidden />
            <span className="tabular font-stat text-body font-semibold text-live neon-green">
              {status === "HALFTIME" ? "HT" : status === "PENALTIES" ? "PEN" : `${minute}'`}
            </span>
          </>
        ) : (
          <>
            <CheckCircle2 className="h-4 w-4 text-ink-faint" aria-hidden />
            <span className="font-condensed text-caption uppercase tracking-[0.08em] text-ink-faint">
              FT
            </span>
          </>
        )}
      </div>

      {/* Home team */}
      <div className="flex min-w-0 flex-1 items-center justify-end gap-sm text-right">
        <TeamName
          team={home}
          variant="code"
          className={cn(
            "text-body",
            homeWon ? "text-ink" : awayWon ? "text-ink-mute" : "text-ink-soft",
          )}
        />
        <Flag team={home} size={26} />
      </div>

      {/* Score or VS */}
      <div className="flex w-[76px] shrink-0 items-center justify-center">
        {hasScore ? (
          <span className="flex items-center gap-xs font-stat text-h3 font-bold leading-none">
            <span className={cn("tabular", homeWon ? "text-ink" : "text-ink-soft")}>
              {score.home}
            </span>
            <span className="text-ink-faint">-</span>
            <span className={cn("tabular", awayWon ? "text-ink" : "text-ink-soft")}>
              {score.away}
            </span>
          </span>
        ) : (
          <span className="font-condensed text-caption uppercase tracking-[0.12em] text-ink-faint">
            vs
          </span>
        )}
      </div>

      {/* Away team */}
      <div className="flex min-w-0 flex-1 items-center gap-sm">
        <Flag team={away} size={26} />
        <TeamName
          team={away}
          variant="code"
          className={cn(
            "text-body",
            awayWon ? "text-ink" : homeWon ? "text-ink-mute" : "text-ink-soft",
          )}
        />
      </div>

      {/* Trailing status chip */}
      <div className="flex w-[92px] shrink-0 items-center justify-end">
        {isLive ? (
          <LiveBadge minute={status === "LIVE" || status === "LIVE_2H" ? minute : undefined} />
        ) : isScheduled ? (
          <span className="glass-chip inline-flex items-center gap-xs px-sm py-xs font-condensed text-caption uppercase tracking-[0.08em] leading-none text-ink-mute">
            <Clock className="h-3 w-3" aria-hidden />
            {match.group ?? "Fixture"}
          </span>
        ) : status === "SUSPENDED" || status === "POSTPONED" ? (
          <span className="glass-chip inline-flex items-center gap-xs px-sm py-xs font-condensed text-caption uppercase tracking-[0.08em] leading-none text-card-yellow">
            <PauseCircle className="h-3 w-3" aria-hidden />
            {status === "POSTPONED" ? "PPD" : "SUSP"}
          </span>
        ) : (
          <span className="glass-chip inline-flex items-center gap-xs px-sm py-xs font-condensed text-caption uppercase tracking-[0.08em] leading-none text-ink-mute">
            <CheckCircle2 className="h-3 w-3" aria-hidden />
            Full-Time
          </span>
        )}
      </div>
    </div>
  );
}
