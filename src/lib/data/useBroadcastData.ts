"use client";

/**
 * ============================================================================
 * useBroadcastData — the single client heartbeat of the 24/7 stream
 * ============================================================================
 * Mounted ONCE by the app shell. Responsibilities:
 *   1. Seed the initial `TournamentSnapshot` into the QueryClient.
 *   2. On a ~1s interval: tick the shared SimEngine to `Date.now()`, push the
 *      fresh snapshot via `setQueryData(qk.snapshot, ...)`, derive a
 *      `FeedSummary`, and feed it to the scene director via `setFeed(...)`.
 *   3. Relay engine GOAL events into the store's `showGoal(...)` overlay.
 *
 * Every timer/listener is torn down on unmount (24/7 discipline). The engine
 * emits GOAL/RED_CARD/KICKOFF/FULLTIME itself; we only bridge GOAL → overlay.
 */

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { TournamentSnapshot } from "@/lib/types";
import { eventBus } from "@/lib/events";
import { useStore } from "@/lib/store";
import type { FeedSummary } from "@/lib/store/scenes";
import { config } from "@/lib/config";
import { qk } from "./keys";
import { getSimEngine } from "./index";

const TICK_MS = 1000;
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

const REAL_POLL_MS = Math.max(4000, config.refreshIntervalMs);

export function useBroadcastData(): void {
  const queryClient = useQueryClient();
  const lastGoalAtRef = useRef<number>(-Infinity);

  useEffect(() => {
    const setFeed = useStore.getState().setFeed;
    const showGoal = useStore.getState().showGoal;
    const push = (snap: TournamentSnapshot) => {
      queryClient.setQueryData<TournamentSnapshot>(qk.snapshot, snap);
      setFeed(toFeedSummary(snap, lastGoalAtRef.current, Date.now()));
    };

    // ---- REAL provider: poll the server /api/snapshot route ---------------
    if (config.provider !== "simulation") {
      const prevScore = new Map<string, string>();
      let stopped = false;

      const pull = async () => {
        try {
          const res = await fetch("/api/snapshot", { cache: "no-store" });
          if (!res.ok) return;
          const { snapshot } = (await res.json()) as { snapshot: TournamentSnapshot };
          if (stopped || !snapshot) return;
          // Diff live scores → fire goal celebrations (free tier has no events).
          for (const m of snapshot.liveMatches) {
            const cur = `${m.score.home}-${m.score.away}`;
            const prev = prevScore.get(m.id);
            if (prev && prev !== cur) {
              const [ph] = prev.split("-").map(Number);
              const team = m.score.home > ph ? "home" : "away";
              lastGoalAtRef.current = Date.now();
              showGoal({ matchId: m.id, team, match: m, minute: m.minute, at: Date.now() });
            }
            prevScore.set(m.id, cur);
          }
          push(snapshot);
        } catch {
          /* keep last good frame */
        }
      };
      pull();
      const interval = setInterval(pull, REAL_POLL_MS);
      return () => {
        stopped = true;
        clearInterval(interval);
      };
    }

    // ---- SIMULATION: client-side deterministic engine ---------------------
    const engine = getSimEngine();
    const now0 = Date.now();
    engine.tick(now0);
    push(engine.getSnapshot(now0));

    const unsubscribe = eventBus.onType("GOAL", (e) => {
      lastGoalAtRef.current = Date.now();
      showGoal({
        matchId: e.matchId,
        team: e.team,
        match: e.match,
        scorer: e.event?.playerName,
        minute: e.event?.minute,
        at: Date.now(),
      });
    });

    const interval = setInterval(() => {
      const now = Date.now();
      engine.tick(now);
      push(engine.getSnapshot(now));
    }, TICK_MS);

    return () => {
      clearInterval(interval);
      unsubscribe();
    };
  }, [queryClient]);
}
