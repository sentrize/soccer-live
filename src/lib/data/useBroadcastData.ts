"use client";

/**
 * ============================================================================
 * useBroadcastData — the single client heartbeat of the 24/7 stream
 * ============================================================================
 * Mounted ONCE by the app shell. It polls the server route `/api/snapshot`,
 * which decides — at RUNTIME — between the real provider (Football-Data.org
 * etc., with the API key kept server-side) and the deterministic simulation.
 * This means switching data sources is just an `.env.local` change + restart —
 * no rebuild, and the client never needs to know which mode is active.
 *
 * Each poll: push the snapshot into React Query, derive the director's
 * FeedSummary, and diff live scores to fire goal celebrations (overlay + 3D
 * fireworks) since some feeds send no discrete goal events.
 *
 * Every timer is torn down on unmount (24/7 discipline).
 */

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { TournamentSnapshot } from "@/lib/types";
import { eventBus } from "@/lib/events";
import { useStore } from "@/lib/store";
import type { FeedSummary } from "@/lib/store/scenes";
import { config } from "@/lib/config";
import { qk } from "./keys";

const POLL_MS = Math.max(2000, Math.min(config.refreshIntervalMs, 5000));
const RECENT_GOAL_WINDOW_MS = 120_000; // 2 min
const UPCOMING_SOON_MS = 30 * 60_000; // 30 min

/** Derive the director's `FeedSummary` from a snapshot + recency of goals. */
function toFeedSummary(snap: TournamentSnapshot, lastGoalAt: number, now: number): FeedSummary {
  const nextKickoff = snap.upcomingMatches
    .map((m) => Date.parse(m.kickoff))
    .filter((t) => !Number.isNaN(t) && t >= now)
    .sort((a, b) => a - b)[0];

  return {
    liveCount: snap.liveMatches.length,
    upcomingSoon: nextKickoff != null && nextKickoff - now <= UPCOMING_SOON_MS,
    recentGoal: now - lastGoalAt <= RECENT_GOAL_WINDOW_MS,
    hasGroups: snap.groups.length > 0,
    hasBracket:
      snap.bracket.quarterFinals.length > 0 ||
      snap.bracket.semiFinals.length > 0 ||
      Boolean(snap.bracket.final),
    hasScorers: snap.topScorers.length > 0,
    hasVenues: snap.venues.length > 0,
    teamCount: snap.teams.length,
  };
}

export function useBroadcastData(): void {
  const queryClient = useQueryClient();
  const lastGoalAtRef = useRef<number>(-Infinity);

  useEffect(() => {
    const setFeed = useStore.getState().setFeed;
    const showGoal = useStore.getState().showGoal;
    const prevScore = new Map<string, string>();
    let stopped = false;

    const pull = async () => {
      try {
        const res = await fetch("/api/snapshot", { cache: "no-store" });
        if (!res.ok) return;
        const { snapshot } = (await res.json()) as { snapshot: TournamentSnapshot };
        if (stopped || !snapshot) return;

        // Diff live scores → fire goal celebrations (overlay + 3D FX).
        for (const m of snapshot.liveMatches) {
          const cur = `${m.score.home}-${m.score.away}`;
          const prev = prevScore.get(m.id);
          if (prev !== undefined && prev !== cur) {
            const [ph] = prev.split("-").map(Number);
            const team: "home" | "away" = m.score.home > ph ? "home" : "away";
            lastGoalAtRef.current = Date.now();
            showGoal({ matchId: m.id, team, match: m, minute: m.minute, at: Date.now() });
            eventBus.emit({ type: "GOAL", matchId: m.id, team, match: m, priority: "NORMAL" });
          }
          prevScore.set(m.id, cur);
        }

        queryClient.setQueryData<TournamentSnapshot>(qk.snapshot, snapshot);
        setFeed(toFeedSummary(snapshot, lastGoalAtRef.current, Date.now()));
      } catch {
        /* keep last good frame — never blank the stream */
      }
    };

    pull();
    const interval = setInterval(pull, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(interval);
    };
  }, [queryClient]);
}
