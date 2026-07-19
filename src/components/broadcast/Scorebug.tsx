"use client";

import { Flag, LiveBadge, TeamName } from "@/components/ui";
import type { Match, MatchStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface ScorebugProps {
  match: Match;
  className?: string;
}

/** Statuses that should surface the pulsing LIVE badge + running minute. */
const LIVE_STATUSES: ReadonlySet<MatchStatus> = new Set<MatchStatus>([
  "LIVE",
  "LIVE_2H",
  "EXTRA_TIME",
  "PENALTIES",
]);

/** Short label for non-live states shown in the center chip. */
function statusLabel(status: MatchStatus): string {
  switch (status) {
    case "HALFTIME":
      return "HT";
    case "FINISHED":
      return "FT";
    case "SCHEDULED":
      return "SOON";
    case "POSTPONED":
      return "PP";
    case "SUSPENDED":
      return "SUSP";
    default:
      return "";
  }
}

/**
 * Scorebug — compact horizontal score bar.
 * Left: home flag + code. Center: big score (font-stat) with a minute/LIVE chip.
 * Right: away code + flag. Competition strip underneath.
 */
export function Scorebug({ match, className }: ScorebugProps) {
  const { home, away, score, status, minute, competition } = match;
  const isLive = LIVE_STATUSES.has(status);
  const goneToPens =
    typeof score.penaltiesHome === "number" && typeof score.penaltiesAway === "number";

  return (
    <div
      className={cn(
        "glass rounded-card overflow-hidden",
        "inline-flex flex-col shadow-e2",
        isLive && "shadow-glow-green",
        className,
      )}
      style={{ minWidth: 420 }}
      role="group"
      aria-label={`${home.name} versus ${away.name}`}
    >
      {/* Score row */}
      <div className="flex items-stretch gap-lg px-lg py-md">
        {/* Home: flag + code */}
        <div className="flex flex-1 items-center justify-end gap-md min-w-0">
          <TeamName
            team={home}
            variant="code"
            className="text-h3 leading-none text-ink truncate"
          />
          <Flag team={home} size={44} />
        </div>

        {/* Center: score + minute/LIVE chip */}
        <div className="flex shrink-0 flex-col items-center gap-xs">
          <div className="flex items-baseline gap-sm">
            <span className="tabular font-stat text-score leading-none text-ink">
              {score.home}
            </span>
            <span className="font-stat text-h2 leading-none text-ink-faint">–</span>
            <span className="tabular font-stat text-score leading-none text-ink">
              {score.away}
            </span>
          </div>

          {isLive ? (
            <LiveBadge minute={minute} />
          ) : (
            <span
              className={cn(
                "glass-chip inline-flex items-center px-md py-xs leading-none",
                "font-condensed text-label uppercase tracking-[0.08em]",
                status === "FINISHED" ? "text-ink-mute" : "text-ink-soft",
              )}
            >
              {statusLabel(status)}
            </span>
          )}

          {goneToPens ? (
            <span className="tabular font-stat text-caption leading-none text-gold">
              PENS {score.penaltiesHome}–{score.penaltiesAway}
            </span>
          ) : null}
        </div>

        {/* Away: code + flag */}
        <div className="flex flex-1 items-center justify-start gap-md min-w-0">
          <Flag team={away} size={44} />
          <TeamName
            team={away}
            variant="code"
            className="text-h3 leading-none text-ink truncate"
          />
        </div>
      </div>

      {/* Competition strip */}
      <div className="flex items-center justify-center border-t border-[rgba(255,255,255,0.08)] bg-[rgba(0,0,0,0.22)] px-lg py-xs">
        <span className="font-condensed text-caption uppercase tracking-[0.14em] text-ink-mute truncate">
          {competition}
        </span>
      </div>
    </div>
  );
}
