"use client";

import { useMemo } from "react";
import { Activity, Radio, Trophy } from "lucide-react";
import type { Match, TeamMatchStats } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  useGroups,
  useLiveMatches,
  useTopScorers,
  useUpcoming,
} from "@/lib/data/hooks";
import {
  GlassPanel,
  Kicker,
  PossessionBar,
  RadialGauge,
  StaggerItem,
  StaggerReveal,
} from "@/components/ui";
import { GroupTableCard } from "@/components/broadcast/GroupTableCard";
import { CountdownPanel } from "@/components/broadcast/CountdownPanel";
import { LiveMatchCard } from "@/components/broadcast/LiveMatchCard";
import { Scorebug } from "@/components/broadcast/Scorebug";
import { TopScorersPanel } from "@/components/broadcast/TopScorersPanel";

/** Fallback stat line so the highlight panel never reads undefined. */
const EMPTY_STATS: TeamMatchStats = {
  possession: 50,
  shots: 0,
  shotsOnTarget: 0,
  corners: 0,
  fouls: 0,
  yellowCards: 0,
  redCards: 0,
  offsides: 0,
  passes: 0,
  passAccuracy: 0,
  xg: 0,
  saves: 0,
};

/** Score a live match by "heat" so the busiest tie becomes the hero card. */
function matchHeat(m: Match): number {
  const goals = m.score.home + m.score.away;
  const xg = (m.stats?.home.xg ?? 0) + (m.stats?.away.xg ?? 0);
  const shots = (m.stats?.home.shots ?? 0) + (m.stats?.away.shots ?? 0);
  const justScored = m.justScored ? 5 : 0;
  return goals * 3 + xg + shots * 0.1 + justScored;
}

/**
 * GlobalDashboardScene — the signature "everything at once" hero scene.
 *
 * Fills the content band (between the 96px header and 72px ticker) of the
 * fixed 1920×1080 stage. A 24-column title-safe grid: LEFT (5col) featured
 * group table + countdown, CENTER (14col) featured live match + scorebug strip
 * of the other live ties, RIGHT (5col) Golden Boot top-5 + a compact
 * possession / xG highlight for the hero match.
 */
export default function GlobalDashboardScene() {
  const liveMatches = useLiveMatches();
  const groups = useGroups();
  const scorers = useTopScorers();
  const upcoming = useUpcoming();

  // Hero match: hottest live tie → any live → next upcoming.
  const heroMatch = useMemo<Match | null>(() => {
    if (liveMatches.length > 0) {
      return [...liveMatches].sort((a, b) => matchHeat(b) - matchHeat(a))[0];
    }
    return upcoming[0] ?? null;
  }, [liveMatches, upcoming]);

  // Other live matches (excluding the hero) for the scorebug strip.
  const otherLive = useMemo<Match[]>(() => {
    if (!heroMatch) return [];
    return liveMatches.filter((m) => m.id !== heroMatch.id).slice(0, 4);
  }, [liveMatches, heroMatch]);

  // Featured group: the one whose top row has the most matches played, else first.
  const featuredGroup = useMemo(() => {
    if (groups.length === 0) return null;
    return (
      [...groups].sort(
        (a, b) => (b.rows[0]?.played ?? 0) - (a.rows[0]?.played ?? 0),
      )[0] ?? groups[0]
    );
  }, [groups]);

  // Next kickoff for the countdown (soonest scheduled upcoming match).
  const nextUp = useMemo<Match | null>(() => {
    if (upcoming.length === 0) return null;
    return [...upcoming].sort(
      (a, b) => new Date(a.kickoff).getTime() - new Date(b.kickoff).getTime(),
    )[0];
  }, [upcoming]);

  // Empty state: no data at all yet (hooks seed initialData, but be defensive).
  const hasAnything =
    heroMatch || featuredGroup || scorers.length > 0 || nextUp;

  if (!hasAnything) {
    return (
      <div className="flex h-full w-full items-center justify-center px-[96px] py-[24px]">
        <div className="flex flex-col items-center gap-lg text-center">
          <Radio className="h-[48px] w-[48px] animate-live-pulse text-live" aria-hidden />
          <span className="font-display text-display-2 uppercase tracking-[0.04em] text-ink-soft">
            Tuning the broadcast feed
          </span>
          <Kicker color="mute">Standby · live data incoming</Kicker>
        </div>
      </div>
    );
  }

  const hs = heroMatch?.stats?.home ?? EMPTY_STATS;
  const as = heroMatch?.stats?.away ?? EMPTY_STATS;

  return (
    <div className="h-full w-full px-[96px] py-[24px]">
      <StaggerReveal
        stagger={0.08}
        className="grid h-full w-full grid-cols-24 gap-lg"
      >
        {/* ── LEFT PANEL (5 col) — featured group + countdown ─────────────── */}
        <StaggerItem className="col-span-5 flex min-h-0 flex-col gap-lg">
          {featuredGroup ? (
            <div className="min-h-0 flex-1">
              <GroupTableCard group={featuredGroup} />
            </div>
          ) : (
            <PanelPlaceholder label="Standings loading" />
          )}

          {nextUp ? (
            <CountdownPanel
              target={nextUp.kickoff}
              label={`Next · ${nextUp.home.code} v ${nextUp.away.code}`}
              className="shrink-0"
            />
          ) : null}
        </StaggerItem>

        {/* ── CENTER STAGE (14 col) — hero match + scorebug strip ──────────── */}
        <StaggerItem className="col-span-14 flex min-h-0 flex-col gap-lg">
          {heroMatch ? (
            <div className="min-h-0 flex-1">
              <LiveMatchCard match={heroMatch} featured />
            </div>
          ) : (
            <PanelPlaceholder label="No live match" className="flex-1" />
          )}

          {/* Other live matches strip */}
          <div className="shrink-0">
            <div className="mb-sm flex items-center gap-sm">
              <Radio className="h-[16px] w-[16px] text-live" strokeWidth={2.5} aria-hidden />
              <Kicker color="live">
                {otherLive.length > 0 ? "Also Live" : "Live Feed"}
              </Kicker>
            </div>
            {otherLive.length > 0 ? (
              <div className="grid grid-cols-2 gap-lg">
                {otherLive.map((m) => (
                  <Scorebug key={m.id} match={m} className="w-full" />
                ))}
              </div>
            ) : (
              <GlassPanel
                variant="glass"
                className="flex items-center justify-center rounded-card px-lg py-md"
              >
                <span className="font-condensed text-label uppercase tracking-[0.08em] text-ink-faint">
                  No other matches in play
                </span>
              </GlassPanel>
            )}
          </div>
        </StaggerItem>

        {/* ── RIGHT PANEL (5 col) — top scorers + possession/xG highlight ─── */}
        <StaggerItem className="col-span-5 flex min-h-0 flex-col gap-lg">
          <div className="min-h-0 flex-1">
            {scorers.length > 0 ? (
              <TopScorersPanel scorers={scorers} title="Golden Boot" limit={5} />
            ) : (
              <PanelPlaceholder label="Scorers loading" className="h-full" />
            )}
          </div>

          {/* Compact possession / xG highlight for the hero match */}
          <GlassPanel
            variant="neon"
            glow="blue"
            className="shrink-0 overflow-hidden rounded-panel p-lg"
          >
            <div className="mb-md flex items-center gap-sm">
              <Activity className="h-[18px] w-[18px] text-blue-electric" strokeWidth={2.5} aria-hidden />
              <Kicker color="blue">Live Highlight</Kicker>
            </div>

            {heroMatch ? (
              <div className="flex flex-col gap-lg">
                {/* Matchup line */}
                <div className="flex items-center justify-between font-condensed text-label uppercase tracking-[0.06em] text-ink-mute">
                  <span className="tabular text-ink-soft">{heroMatch.home.code}</span>
                  <span className="text-ink-faint">vs</span>
                  <span className="tabular text-ink-soft">{heroMatch.away.code}</span>
                </div>

                {/* Possession */}
                <div className="flex flex-col gap-sm">
                  <Kicker color="mute">Possession</Kicker>
                  <PossessionBar
                    home={hs.possession}
                    away={as.possession}
                    homeTeam={heroMatch.home}
                    awayTeam={heroMatch.away}
                  />
                </div>

                {/* xG face-off */}
                <div className="flex items-center justify-between gap-md">
                  <div className="flex flex-col items-center gap-xs">
                    <RadialGauge
                      value={Number(hs.xg.toFixed(1))}
                      max={4}
                      label="xG"
                      size={104}
                      color={heroMatch.home.primaryColor}
                    />
                    <span className="font-condensed text-caption uppercase tracking-[0.06em] text-ink-mute tabular">
                      {heroMatch.home.code}
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-xs self-center">
                    <Trophy className="h-[20px] w-[20px] text-gold" aria-hidden />
                    <span className="font-condensed text-caption uppercase tracking-[0.08em] text-ink-faint">
                      xG Race
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-xs">
                    <RadialGauge
                      value={Number(as.xg.toFixed(1))}
                      max={4}
                      label="xG"
                      size={104}
                      color={heroMatch.away.primaryColor}
                    />
                    <span className="font-condensed text-caption uppercase tracking-[0.06em] text-ink-mute tabular">
                      {heroMatch.away.code}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <span className="font-condensed text-label uppercase tracking-[0.08em] text-ink-faint">
                Awaiting live stats
              </span>
            )}
          </GlassPanel>
        </StaggerItem>
      </StaggerReveal>
    </div>
  );
}

/** Simple glass placeholder for empty sub-panels. */
function PanelPlaceholder({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <GlassPanel
      variant="heavy"
      className={cn(
        "flex items-center justify-center rounded-panel p-xl",
        className,
      )}
    >
      <span className="font-condensed text-label uppercase tracking-[0.08em] text-ink-faint">
        {label}
      </span>
    </GlassPanel>
  );
}
