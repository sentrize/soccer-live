"use client";

/**
 * LiveStatsScene — `live-stats`
 * ----------------------------------------------------------------------------
 * A full-bleed cinematic StatsSpotlight for the HOTTEST live match. "Hottest"
 * is scored by on-pitch drama (goals + shots on target + cards + total xG +
 * how deep into the match we are). Falls back to the most recent finished
 * match when nothing is live, and to a tasteful standby card when the feed is
 * still warming up. Fills the content band between the 96px header and the
 * 72px ticker; never renders either itself.
 */

import { useMemo } from "react";
import { Activity, Radio } from "lucide-react";
import type { Match, MatchStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useLiveMatches, useFinished } from "@/lib/data/hooks";
import { StatsSpotlight } from "@/components/broadcast/StatsSpotlight";
import { GlassPanel, Kicker, StaggerReveal, StaggerItem } from "@/components/ui";

const LIVE_STATUSES: MatchStatus[] = ["LIVE", "LIVE_2H", "EXTRA_TIME", "PENALTIES"];

/**
 * Heat score for a match — bigger = more broadcast-worthy right now.
 * Weighted toward goals and clear-cut chances, nudged by match progression so
 * a tense late game edges out a quiet early one.
 */
function heat(m: Match): number {
  const goals = (m.score?.home ?? 0) + (m.score?.away ?? 0);
  const s = m.stats;
  const sot = s ? s.home.shotsOnTarget + s.away.shotsOnTarget : 0;
  const cards = s
    ? s.home.yellowCards + s.away.yellowCards + (s.home.redCards + s.away.redCards) * 3
    : 0;
  const xg = s ? s.home.xg + s.away.xg : 0;
  const progress = Math.min(m.minute ?? 0, 120) / 120;
  return goals * 10 + sot * 2 + cards * 1.5 + xg * 3 + progress * 4;
}

/** Pick the hottest live match, else the most recently played finished one. */
function pickFeatured(live: Match[], finished: Match[]): { match: Match | null; live: boolean } {
  if (live.length > 0) {
    const best = [...live].sort((a, b) => heat(b) - heat(a))[0];
    return { match: best, live: true };
  }
  if (finished.length > 0) {
    // finishedMatches is newest-first per the sim; guard by picking the richest.
    const best = [...finished].sort((a, b) => heat(b) - heat(a))[0];
    return { match: best, live: false };
  }
  return { match: null, live: false };
}

/** Standby card shown before any match data has arrived. */
function Standby() {
  return (
    <div className="flex h-full w-full items-center justify-center px-[96px] py-[24px]">
      <GlassPanel
        variant="heavy"
        glow="blue"
        className="flex flex-col items-center gap-lg rounded-panel px-3xl py-2xl text-center"
      >
        <span className="relative flex h-[64px] w-[64px] items-center justify-center">
          <span
            className="absolute inset-0 rounded-full bg-blue-electric/25 blur-xl animate-live-pulse"
            aria-hidden
          />
          <Radio className="relative h-[40px] w-[40px] text-blue-electric" aria-hidden />
        </span>
        <Kicker color="blue">Live Stats</Kicker>
        <h2 className="font-display text-display-2 font-semibold uppercase leading-none text-ink text-scrim">
          Awaiting Kick-Off
        </h2>
        <p className="max-w-[560px] text-body-lg text-ink-mute">
          Match statistics will spotlight here the moment a fixture goes live.
        </p>
      </GlassPanel>
    </div>
  );
}

export default function LiveStatsScene() {
  const live = useLiveMatches();
  const finished = useFinished();

  const { match, live: isLive } = useMemo(
    () => pickFeatured(live ?? [], finished ?? []),
    [live, finished],
  );

  if (!match) {
    return <Standby />;
  }

  const statusIsLive = isLive && LIVE_STATUSES.includes(match.status);

  return (
    <div className="h-full w-full px-[96px] py-[24px]">
      <StaggerReveal className="flex h-full w-full flex-col gap-lg" stagger={0.08}>
        {/* Scene banner: live vs. replay context + venue. */}
        <StaggerItem>
          <div className="flex items-center justify-between gap-lg">
            <div className="flex items-center gap-md">
              <span
                className={cn(
                  "inline-flex items-center gap-sm rounded-chip px-md py-xs font-condensed text-label uppercase tracking-[0.08em] leading-none",
                  statusIsLive
                    ? "glass-chip text-live"
                    : "glass-chip text-ink-mute",
                )}
              >
                {statusIsLive ? (
                  <span className="live-dot h-[10px] w-[10px] rounded-full bg-live" aria-hidden />
                ) : (
                  <Activity className="h-[16px] w-[16px]" aria-hidden />
                )}
                {statusIsLive ? "Live Now" : "Full-Time Review"}
              </span>
              <span className="font-condensed text-h3 uppercase tracking-[0.02em] text-ink-soft">
                {match.home.code} <span className="text-ink-faint">vs</span> {match.away.code}
              </span>
            </div>
            <div className="flex min-w-0 items-center gap-sm text-right">
              <span className="truncate font-condensed text-h3 text-ink-mute">
                {match.venue?.name}
              </span>
              {match.venue?.city ? (
                <span className="truncate text-body text-ink-faint">· {match.venue.city}</span>
              ) : null}
            </div>
          </div>
        </StaggerItem>

        {/* Full-bleed cinematic spotlight fills the remaining band. */}
        <StaggerItem className="min-h-0 flex-1">
          <StatsSpotlight match={match} />
        </StaggerItem>
      </StaggerReveal>
    </div>
  );
}
