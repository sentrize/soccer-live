"use client";

import { useMemo } from "react";
import { CalendarClock, CheckCircle2, ListChecks, Trophy } from "lucide-react";
import type { Match } from "@/lib/types";
import { cn, pad2 } from "@/lib/utils";
import { GlassPanel, Kicker, SectionTitle, StaggerItem, StaggerReveal } from "@/components/ui";
import { MiniMatchRow } from "@/components/broadcast/MiniMatchRow";
import { useUpcoming, useFinished } from "@/lib/data/hooks";

/** Max rows per column that comfortably fit the ~840px content band at 52px/row + gaps. */
const MAX_ROWS = 11;

/** Sort upcoming fixtures by kickoff time (earliest first); stable on identical ISO. */
function byKickoffAsc(a: Match, b: Match): number {
  const ta = Date.parse(a.kickoff);
  const tb = Date.parse(b.kickoff);
  if (Number.isNaN(ta) || Number.isNaN(tb)) return 0;
  return ta - tb;
}

/** Sort finished results by kickoff time (most recent first). */
function byKickoffDesc(a: Match, b: Match): number {
  return -byKickoffAsc(a, b);
}

/** UTC "MON DD" label for the header date pill (stage-safe, no locale drift). */
function todayLabel(): string {
  const d = new Date();
  const months = [
    "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
    "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
  ];
  return `${months[d.getUTCMonth()]} ${pad2(d.getUTCDate())}`;
}

interface MatchColumnProps {
  title: string;
  kicker: string;
  matches: Match[];
  accent: "gold" | "blue";
  glow: "gold" | "blue";
  icon: typeof CalendarClock;
  emptyIcon: typeof CalendarClock;
  emptyText: string;
}

/** One titled, glass column of MiniMatchRows with a count chip + empty state. */
function MatchColumn({
  title,
  kicker,
  matches,
  accent,
  glow,
  icon: Icon,
  emptyIcon: EmptyIcon,
  emptyText,
}: MatchColumnProps) {
  const visible = matches.slice(0, MAX_ROWS);
  const overflow = matches.length - visible.length;

  return (
    <GlassPanel
      variant="glass"
      glow={glow}
      className="flex min-h-0 flex-1 flex-col gap-lg rounded-panel p-xl"
    >
      {/* Column header: section title + live count chip */}
      <div className="flex items-start justify-between gap-md">
        <SectionTitle title={title} kicker={kicker} icon={Icon} accent={accent} />
        <div
          className={cn(
            "glass-chip flex shrink-0 items-baseline gap-xs px-md py-sm",
            accent === "gold" ? "text-gold" : "text-blue-electric",
          )}
        >
          <span className="tabular font-stat text-stat-lg font-bold leading-none">
            {matches.length}
          </span>
          <span className="font-condensed text-caption uppercase tracking-[0.08em] text-ink-mute">
            {matches.length === 1 ? "match" : "matches"}
          </span>
        </div>
      </div>

      {/* Rows or empty state */}
      {visible.length > 0 ? (
        <StaggerReveal stagger={0.05} className="flex min-h-0 flex-1 flex-col gap-sm">
          {visible.map((match) => (
            <StaggerItem key={match.id}>
              <MiniMatchRow match={match} />
            </StaggerItem>
          ))}
          {overflow > 0 ? (
            <div className="mt-auto flex items-center justify-center pt-sm">
              <span className="glass-chip px-md py-xs font-condensed text-caption uppercase tracking-[0.08em] text-ink-mute">
                +{overflow} more
              </span>
            </div>
          ) : null}
        </StaggerReveal>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-md text-center">
          <EmptyIcon className="h-[56px] w-[56px] text-ink-faint" aria-hidden />
          <p className="max-w-[380px] font-condensed text-h3 uppercase tracking-[0.04em] text-ink-mute">
            {emptyText}
          </p>
        </div>
      )}
    </GlassPanel>
  );
}

/**
 * TodaysMatchesScene — two-column overview of the day's football:
 * left = TODAY / UPCOMING fixtures (useUpcoming), right = RESULTS (useFinished).
 * Presentational rows via MiniMatchRow; entrance via StaggerReveal. Guards empty data.
 */
export default function TodaysMatchesScene() {
  const upcoming = useUpcoming();
  const finished = useFinished();

  const upcomingSorted = useMemo(
    () => [...(upcoming ?? [])].sort(byKickoffAsc),
    [upcoming],
  );
  const finishedSorted = useMemo(
    () => [...(finished ?? [])].sort(byKickoffDesc),
    [finished],
  );

  const dateLabel = useMemo(() => todayLabel(), []);

  return (
    <div className="relative flex h-full w-full flex-col px-[96px] py-[24px]">
      {/* Ambient hero glow bleeding from the top */}
      <div
        className="pointer-events-none absolute inset-0 bg-[image:var(--glow-hero)] opacity-70"
        aria-hidden
      />

      {/* Scene heading */}
      <div className="relative z-10 mb-lg flex items-end justify-between gap-lg">
        <div className="flex flex-col gap-sm">
          <Kicker color="blue">Match Centre</Kicker>
          <h1 className="flex items-center gap-md font-display text-display-1 font-bold uppercase leading-none text-ink text-scrim">
            <ListChecks className="h-[52px] w-[52px] text-blue-electric" aria-hidden />
            Today&apos;s Football
          </h1>
        </div>
        <div className="glass-chip flex items-center gap-sm px-lg py-sm">
          <CalendarClock className="h-[26px] w-[26px] text-gold" aria-hidden />
          <span className="tabular font-stat text-h3 font-semibold tracking-[0.04em] text-ink-soft">
            {dateLabel}
          </span>
          <span className="font-condensed text-caption uppercase tracking-[0.08em] text-ink-faint">
            UTC
          </span>
        </div>
      </div>

      {/* Two columns */}
      <div className="relative z-10 grid min-h-0 flex-1 grid-cols-2 gap-lg">
        <MatchColumn
          title="Today / Upcoming"
          kicker="Kickoff Schedule"
          matches={upcomingSorted}
          accent="blue"
          glow="blue"
          icon={CalendarClock}
          emptyIcon={CalendarClock}
          emptyText="No upcoming fixtures on the schedule right now"
        />
        <MatchColumn
          title="Results"
          kicker="Full-Time"
          matches={finishedSorted}
          accent="gold"
          glow="gold"
          icon={Trophy}
          emptyIcon={CheckCircle2}
          emptyText="No completed matches yet today"
        />
      </div>
    </div>
  );
}
