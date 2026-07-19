"use client";

import { useMemo } from "react";
import { Swords, Sparkles } from "lucide-react";
import type { BracketMatch, Match, Team } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useBracket, useUpcoming, useTeams, useFinished } from "@/lib/data/hooks";
import { StaggerReveal, StaggerItem, Kicker, GlassPanel } from "@/components/ui";
import {
  TeamComparison,
  type TeamComparisonStats,
} from "@/components/broadcast/TeamComparison";

/**
 * TeamComparisonScene — VS head-to-head of two notable teams.
 *
 * Team selection priority:
 *   1. The two teams meeting in the next (upcoming / live) semi-final, derived
 *      from the bracket — the marquee pairing.
 *   2. The two teams in the next upcoming knockout / group fixture.
 *   3. The two top FIFA-ranked teams as a last resort.
 *
 * Per-team comparison metrics (form, goals for/against, wins) are aggregated
 * from finished matches so the face-to-face rail is populated when possible.
 * Fully guards for empty data — renders a tasteful empty state, never crashes.
 */

/** A semi-final tie whose both slots have resolved teams. */
function resolveSemiFinal(
  semiFinals: BracketMatch[] | undefined,
): { home: Team; away: Team } | null {
  if (!semiFinals || semiFinals.length === 0) return null;
  // Prefer LIVE, then not-yet-finished ties, then any fully-populated tie.
  const ordered = [...semiFinals].sort((a, b) => rank(a) - rank(b));
  for (const tie of ordered) {
    const home = tie.home?.team;
    const away = tie.away?.team;
    if (home && away) return { home, away };
  }
  return null;
}

function rank(m: BracketMatch): number {
  if (m.status === "LIVE" || m.status === "LIVE_2H" || m.status === "HALFTIME") return 0;
  if (m.status !== "FINISHED") return 1;
  return 2;
}

/** Pull the two teams of the soonest upcoming fixture. */
function resolveUpcoming(upcoming: Match[] | undefined): { home: Team; away: Team } | null {
  if (!upcoming || upcoming.length === 0) return null;
  const soonest = [...upcoming].sort(
    (a, b) => new Date(a.kickoff).getTime() - new Date(b.kickoff).getTime(),
  )[0];
  if (soonest?.home && soonest?.away) return { home: soonest.home, away: soonest.away };
  return null;
}

/** Two best FIFA-ranked teams (lower number = better). */
function resolveTopRanked(teams: Team[] | undefined): { home: Team; away: Team } | null {
  if (!teams || teams.length < 2) return null;
  const ranked = [...teams].sort(
    (a, b) => (a.fifaRanking ?? 9999) - (b.fifaRanking ?? 9999),
  );
  return { home: ranked[0], away: ranked[1] };
}

/** Aggregate simple season metrics for a team from finished matches. */
function statsForTeam(team: Team, finished: Match[]): TeamComparisonStats {
  const form: ("W" | "D" | "L")[] = [];
  let goalsFor = 0;
  let goalsAgainst = 0;
  let wins = 0;
  let cleanSheets = 0;

  // Most recent first, then reverse so form reads oldest → newest (last = latest).
  const played = finished
    .filter((m) => m.home?.id === team.id || m.away?.id === team.id)
    .sort((a, b) => new Date(b.kickoff).getTime() - new Date(a.kickoff).getTime())
    .slice(0, 6);

  for (const m of played) {
    const isHome = m.home?.id === team.id;
    const gf = isHome ? m.score.home : m.score.away;
    const ga = isHome ? m.score.away : m.score.home;
    goalsFor += gf;
    goalsAgainst += ga;
    if (ga === 0) cleanSheets += 1;
    if (gf > ga) {
      wins += 1;
      form.push("W");
    } else if (gf < ga) {
      form.push("L");
    } else {
      form.push("D");
    }
  }

  return {
    form: form.reverse(),
    goalsFor,
    goalsAgainst,
    wins,
    cleanSheets,
  };
}

export default function TeamComparisonScene() {
  const bracket = useBracket();
  const upcoming = useUpcoming();
  const teams = useTeams();
  const finished = useFinished();

  const pairing = useMemo(
    () =>
      resolveSemiFinal(bracket?.semiFinals) ??
      resolveUpcoming(upcoming) ??
      resolveTopRanked(teams),
    [bracket, upcoming, teams],
  );

  const source = useMemo(() => {
    if (resolveSemiFinal(bracket?.semiFinals)) return "Semi-final preview";
    if (resolveUpcoming(upcoming)) return "Next fixture";
    return "Top of the FIFA ranking";
  }, [bracket, upcoming]);

  const homeStats = useMemo(
    () => (pairing ? statsForTeam(pairing.home, finished ?? []) : undefined),
    [pairing, finished],
  );
  const awayStats = useMemo(
    () => (pairing ? statsForTeam(pairing.away, finished ?? []) : undefined),
    [pairing, finished],
  );

  return (
    <div className="relative h-full w-full px-[96px] py-[24px]">
      {/* Ambient stage glow, full-bleed inside the content band. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 bg-[image:var(--glow-hero)] opacity-70"
      />

      {pairing ? (
        <StaggerReveal
          stagger={0.08}
          className="relative z-10 flex h-full w-full flex-col gap-lg"
        >
          {/* Scene kicker / title band */}
          <StaggerItem className="shrink-0">
            <div className="flex items-end justify-between gap-lg">
              <div className="flex flex-col gap-xs">
                <Kicker color="gold" className="flex items-center gap-sm text-label">
                  <Swords className="h-[20px] w-[20px]" aria-hidden />
                  Team Comparison
                </Kicker>
                <h1 className="font-display text-display-1 uppercase leading-none text-ink text-scrim">
                  Tale of the Tape
                </h1>
              </div>
              <div className="glass-chip flex items-center gap-sm rounded-chip px-lg py-sm">
                <Sparkles className="h-[18px] w-[18px] text-blue-electric" aria-hidden />
                <span className="font-condensed text-label uppercase tracking-[0.08em] text-ink-mute">
                  {source}
                </span>
              </div>
            </div>
          </StaggerItem>

          {/* The VS compare screen fills the rest of the band. */}
          <StaggerItem className="min-h-0 flex-1">
            <div className="h-full w-full">
              <TeamComparison
                home={pairing.home}
                away={pairing.away}
                homeStats={homeStats}
                awayStats={awayStats}
              />
            </div>
          </StaggerItem>
        </StaggerReveal>
      ) : (
        <div className="relative z-10 flex h-full w-full items-center justify-center">
          <GlassPanel
            variant="heavy"
            glow="gold"
            className={cn(
              "flex flex-col items-center gap-lg rounded-panel px-3xl py-2xl text-center",
            )}
          >
            <Swords className="h-[64px] w-[64px] text-gold neon-gold" aria-hidden />
            <div className="flex flex-col gap-sm">
              <Kicker color="gold" className="text-label">
                Team Comparison
              </Kicker>
              <p className="font-display text-display-2 uppercase leading-none text-ink text-scrim">
                Awaiting the next matchup
              </p>
              <p className="font-ui text-body-lg text-ink-mute">
                Pairings will appear once the draw is set.
              </p>
            </div>
          </GlassPanel>
        </div>
      )}
    </div>
  );
}
