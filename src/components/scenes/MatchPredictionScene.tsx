"use client";

import { useMemo } from "react";
import { TrendingUp, MapPin, CalendarClock } from "lucide-react";
import type { Match } from "@/lib/types";
import { useUpcoming } from "@/lib/data/hooks";
import {
  StaggerReveal,
  StaggerItem,
  Kicker,
  GlassPanel,
  TeamCrest,
  TeamName,
  Flag,
  CountdownClock,
} from "@/components/ui";
import { MatchPrediction } from "@/components/broadcast/MatchPrediction";

/**
 * MatchPredictionScene — model forecast for the NEXT upcoming match.
 *
 * Composition (per FEATURE_CONTRACTS scene spec):
 *   - Headline "MATCH PREDICTION" band with team crests + a live countdown to
 *     kickoff, plus venue / competition context.
 *   - The <MatchPrediction> feature card (win/draw/win split, predicted score,
 *     xG projection) filling the rest of the content band.
 *
 * Match selection: the soonest upcoming fixture (useUpcoming[0], guarded by an
 * explicit kickoff sort so ordering never matters). Fully guards for empty data
 * — renders a tasteful empty state and never crashes.
 */

/** Soonest upcoming fixture with both teams resolved. */
function nextUpcoming(upcoming: Match[] | undefined): Match | null {
  if (!upcoming || upcoming.length === 0) return null;
  const withTeams = upcoming.filter((m) => m?.home && m?.away && m?.kickoff);
  if (withTeams.length === 0) return null;
  return [...withTeams].sort(
    (a, b) => new Date(a.kickoff).getTime() - new Date(b.kickoff).getTime(),
  )[0];
}

export default function MatchPredictionScene() {
  const upcoming = useUpcoming();

  const match = useMemo(() => nextUpcoming(upcoming), [upcoming]);

  return (
    <div className="relative h-full w-full px-[96px] py-[24px]">
      {/* Ambient stage glow, full-bleed inside the content band. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 bg-[image:var(--glow-hero)] opacity-70"
      />

      {match ? (
        <StaggerReveal
          stagger={0.08}
          className="relative z-10 flex h-full w-full flex-col gap-lg"
        >
          {/* Headline band: title + fixture crests + countdown. */}
          <StaggerItem className="shrink-0">
            <div className="flex items-center justify-between gap-xl">
              <div className="flex flex-col gap-xs">
                <Kicker color="gold" className="flex items-center gap-sm text-label">
                  <TrendingUp className="h-[20px] w-[20px]" aria-hidden />
                  Model Forecast
                </Kicker>
                <h1 className="font-display text-display-1 uppercase leading-none text-ink text-scrim">
                  Match Prediction
                </h1>
                <div className="mt-xs flex flex-wrap items-center gap-lg">
                  <span className="inline-flex items-center gap-sm font-condensed text-label uppercase tracking-[0.06em] text-ink-mute">
                    <CalendarClock className="h-[18px] w-[18px] text-blue-electric" aria-hidden />
                    {match.competition}
                    {match.group ? ` • ${match.group}` : match.round ? ` • ${match.round}` : ""}
                  </span>
                  {match.venue ? (
                    <span className="inline-flex items-center gap-sm font-condensed text-label uppercase tracking-[0.06em] text-ink-mute">
                      <MapPin className="h-[18px] w-[18px] text-blue-electric" aria-hidden />
                      {match.venue.name}, {match.venue.city}
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Fixture identity + countdown to kickoff. */}
              <div className="flex shrink-0 items-center gap-xl">
                <FixtureBadge match={match} />
                <GlassPanel
                  variant="chip"
                  className="flex items-center rounded-panel px-xl py-md"
                >
                  <CountdownClock target={match.kickoff} label="Kickoff In" />
                </GlassPanel>
              </div>
            </div>
          </StaggerItem>

          {/* The prediction card fills the remaining band. */}
          <StaggerItem className="min-h-0 flex-1">
            <div className="h-full w-full">
              <MatchPrediction match={match} />
            </div>
          </StaggerItem>
        </StaggerReveal>
      ) : (
        <div className="relative z-10 flex h-full w-full items-center justify-center">
          <GlassPanel
            variant="heavy"
            glow="gold"
            className="flex flex-col items-center gap-lg rounded-panel px-3xl py-2xl text-center"
          >
            <TrendingUp className="h-[64px] w-[64px] text-gold neon-gold" aria-hidden />
            <div className="flex flex-col gap-sm">
              <Kicker color="gold" className="text-label">
                Match Prediction
              </Kicker>
              <p className="font-display text-display-2 uppercase leading-none text-ink text-scrim">
                Awaiting the next fixture
              </p>
              <p className="font-ui text-body-lg text-ink-mute">
                Forecasts appear once the next kickoff is scheduled.
              </p>
            </div>
          </GlassPanel>
        </div>
      )}
    </div>
  );
}

/** Home crest + VS + away crest chip for the headline band. */
function FixtureBadge({ match }: { match: Match }) {
  const { home, away } = match;
  return (
    <div className="flex items-center gap-lg">
      <div className="flex items-center gap-md">
        <TeamCrest team={home} size={56} />
        <div className="flex flex-col items-start gap-xs">
          <TeamName team={home} variant="code" className="text-h3 leading-none" />
          <Flag team={home} size={24} />
        </div>
      </div>

      <span className="font-display text-h2 uppercase tracking-[0.08em] text-ink-faint">
        vs
      </span>

      <div className="flex items-center gap-md">
        <div className="flex flex-col items-end gap-xs">
          <TeamName team={away} variant="code" className="text-h3 leading-none" />
          <Flag team={away} size={24} />
        </div>
        <TeamCrest team={away} size={56} />
      </div>
    </div>
  );
}
