"use client";

import Link from "next/link";
import { ArrowLeft, Goal, Square } from "lucide-react";
import type { MatchEvent } from "@/lib/types";
import { useBroadcastData } from "@/lib/data/useBroadcastData";
import { useLiveMatches, useUpcoming, useFinished, useTopScorers } from "@/lib/data/hooks";
import { LiveMatchCard } from "./LiveMatchCard";
import { StatsSpotlight } from "./StatsSpotlight";
import { MatchPrediction } from "./MatchPrediction";
import { TopScorersPanel } from "./TopScorersPanel";
import { MiniMatchRow } from "./MiniMatchRow";
import {
  CountdownClock,
  GlassPanel,
  Kicker,
  LiveBadge,
  SectionTitle,
} from "@/components/ui";
import { cn } from "@/lib/utils";

const STAGE_LABEL: Record<string, string> = {
  GROUP: "Group Stage",
  ROUND_OF_32: "Round of 32",
  ROUND_OF_16: "Round of 16",
  QUARTER_FINAL: "Quarter-final",
  SEMI_FINAL: "Semi-final",
  THIRD_PLACE: "Third-place Play-off",
  FINAL: "The Final",
};

function EventRow({ ev, homeId }: { ev: MatchEvent; homeId: string }) {
  const isHome = ev.teamId === homeId;
  const icon =
    ev.type === "GOAL" ? (
      <Goal size={18} className="text-live" />
    ) : ev.type === "RED_CARD" ? (
      <Square size={14} className="fill-danger text-danger" />
    ) : (
      <Square size={14} className="fill-card-yellow text-card-yellow" />
    );
  return (
    <div className={cn("flex items-center gap-sm py-1 text-body", isHome ? "flex-row" : "flex-row-reverse text-right")}>
      <span className="w-10 shrink-0 font-stat tabular text-ink-mute">{ev.minute}&apos;</span>
      {icon}
      <span className="text-ink-soft">{ev.playerName}</span>
    </div>
  );
}

/**
 * Match Centre — driven by the live data feed. Headlines the marquee match:
 * the Final if the tournament has reached it, otherwise the current live match
 * (or the most recent result). Shows a kickoff countdown + prediction before
 * kickoff, the route to the final, and the Golden Boot race.
 */
export function FeaturedMatch() {
  useBroadcastData();
  const live = useLiveMatches();
  const upcoming = useUpcoming();
  const finished = useFinished();
  const scorers = useTopScorers();

  const all = [...live, ...upcoming, ...finished];
  const finalMatch = all.find((m) => m.stage === "FINAL");
  // Priority: something live → the Final → most recent result → next fixture.
  const featured = live[0] ?? finalMatch ?? finished[0] ?? upcoming[0] ?? null;

  if (!featured) {
    return (
      <div className="fixed inset-0 grid place-items-center bg-base bg-[image:var(--bg-mesh)]">
        <p className="text-h3 text-ink-mute">Waiting for match data…</p>
      </div>
    );
  }

  const isLive = featured.status !== "SCHEDULED" && featured.status !== "FINISHED";
  const isScheduled = featured.status === "SCHEDULED";
  const isFinal = featured.stage === "FINAL";
  const stageLabel = STAGE_LABEL[featured.stage] ?? featured.competition;

  const goalsAndCards = (featured.events ?? []).filter(
    (e) => e.type === "GOAL" || e.type === "RED_CARD" || e.type === "YELLOW_CARD",
  );
  const semis = finished.filter((m) => m.stage === "SEMI_FINAL");
  const thirdPlace = finished.find((m) => m.stage === "THIRD_PLACE");
  const road = [...semis, ...(thirdPlace ? [thirdPlace] : [])];

  const title = isFinal
    ? "The Final"
    : isLive
      ? "Live Match"
      : featured.status === "FINISHED"
        ? "Latest Result"
        : "Featured Match";

  return (
    <div className="fixed inset-0 overflow-y-auto bg-base bg-[image:var(--bg-mesh)]">
      <div className="mx-auto max-w-[1720px] px-2xl py-xl">
        {/* top bar */}
        <div className="mb-lg flex items-center justify-between">
          <Link
            href="/"
            className="glass-chip inline-flex items-center gap-sm px-4 py-2 text-caption uppercase tracking-widest text-ink-mute transition-colors hover:text-gold"
          >
            <ArrowLeft size={16} /> Broadcast
          </Link>
          <div className="flex items-center gap-md">
            <Kicker color="gold">{stageLabel} · Match Centre</Kicker>
            {isLive ? <LiveBadge minute={`${featured.minute}'`} /> : null}
          </div>
        </div>

        <SectionTitle
          title={title}
          kicker={`${featured.home.name} vs ${featured.away.name}`}
          accent="gold"
        />

        {/* Hero: match card + right rail (stats, else pre-match countdown+prediction) */}
        <div
          className={cn(
            "mt-lg grid grid-cols-1 gap-lg",
            (featured.stats || isScheduled) && "xl:grid-cols-[1.15fr_1fr]",
          )}
        >
          <LiveMatchCard match={featured} featured />

          {featured.stats ? (
            <StatsSpotlight match={featured} />
          ) : isScheduled ? (
            <div className="flex flex-col gap-lg">
              <GlassPanel
                variant="neon"
                glow="gold"
                className="flex flex-col items-center justify-center gap-md p-2xl"
              >
                <Kicker color="gold">
                  {isFinal ? "The Final kicks off in" : "Kick-off in"}
                </Kicker>
                <CountdownClock target={featured.kickoff} />
                <span className="text-center text-body text-ink-mute">
                  {featured.venue?.name}
                  {featured.venue?.city ? ` · ${featured.venue.city}` : ""}
                </span>
              </GlassPanel>
              <MatchPrediction match={featured} />
            </div>
          ) : null}
        </div>

        {/* timeline (only when the feed provides events) */}
        {goalsAndCards.length > 0 ? (
          <GlassPanel className="mt-lg p-lg">
            <Kicker color="silver">Match Timeline</Kicker>
            <div className="mt-md grid grid-cols-1 gap-x-2xl gap-y-1 md:grid-cols-2">
              {goalsAndCards.map((ev) => (
                <EventRow key={ev.id} ev={ev} homeId={featured.home.id} />
              ))}
            </div>
          </GlassPanel>
        ) : null}

        {/* Road to the final + Golden Boot */}
        <div className="mt-2xl grid grid-cols-1 gap-lg xl:grid-cols-[1fr_1fr]">
          <GlassPanel className="flex flex-col gap-md p-lg">
            <SectionTitle title={road.length > 0 ? "Road to the Final" : "Upcoming"} accent="blue" />
            <div className="flex flex-col gap-sm">
              {(road.length > 0 ? road : upcoming.slice(0, 6)).map((m) => (
                <MiniMatchRow key={m.id} match={m} />
              ))}
            </div>
          </GlassPanel>

          <TopScorersPanel scorers={scorers} title="Golden Boot" limit={8} />
        </div>
      </div>
    </div>
  );
}
