"use client";

/**
 * ============================================================================
 * CLIENT data hooks — read the pushed snapshot with stable `select` slices
 * ============================================================================
 * The broadcast loop pushes a fresh `TournamentSnapshot` into the query cache
 * via `queryClient.setQueryData(qk.snapshot, ...)` (see useBroadcastData). These
 * hooks NEVER define a `queryFn` — they subscribe to `qk.snapshot` and derive a
 * slice via `select`, so components only re-render when their slice changes.
 *
 * `initialData` comes from a first synchronous snapshot of the shared engine so
 * the very first paint is already populated (no loading flash).
 */

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type {
  AssistLeader,
  Bracket,
  GoalkeeperLeader,
  GroupTable,
  Match,
  NewsItem,
  PlayerRatingLeader,
  RankingRow,
  ScorerLeader,
  Team,
  Tournament,
  TournamentSnapshot,
  Venue,
} from "@/lib/types";
import { qk } from "./keys";
import { getSimEngine } from "./index";

/** First synchronous snapshot for initialData (populates the first paint). */
function initialSnapshot(): TournamentSnapshot {
  const engine = getSimEngine();
  engine.tick(Date.now());
  return engine.getSnapshot(Date.now());
}

/**
 * Core hook: subscribe to the pushed snapshot and apply a memoized selector.
 * The broadcast loop pushes fresh snapshots via `setQueryData`; the `queryFn`
 * here is only a fallback that returns the engine's current snapshot (so React
 * Query never errors with "No queryFn"). `staleTime: Infinity` + no refetch
 * interval means it is effectively push-driven.
 */
function useSnapshotSlice<T>(select: (s: TournamentSnapshot) => T): T {
  const { data } = useQuery({
    queryKey: qk.snapshot,
    queryFn: () => {
      const engine = getSimEngine();
      const now = Date.now();
      engine.tick(now);
      return engine.getSnapshot(now);
    },
    initialData: initialSnapshot,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    select,
  });
  // `data` is always defined thanks to initialData.
  return data as T;
}

// --- Whole snapshot / tournament -------------------------------------------

export function useSnapshot(): TournamentSnapshot {
  return useSnapshotSlice((s) => s);
}

export function useTournament(): Tournament {
  return useSnapshotSlice((s) => s.tournament);
}

// --- Matches ----------------------------------------------------------------

export function useLiveMatches(): Match[] {
  return useSnapshotSlice((s) => s.liveMatches);
}

export function useUpcoming(): Match[] {
  return useSnapshotSlice((s) => s.upcomingMatches);
}

export function useFinished(): Match[] {
  return useSnapshotSlice((s) => s.finishedMatches);
}

/** A single match by id (searches live → upcoming → finished). */
export function useMatch(id: string): Match | null {
  const all = useSnapshotSlice((s) => [
    ...s.liveMatches,
    ...s.upcomingMatches,
    ...s.finishedMatches,
  ]);
  return useMemo(() => all.find((m) => m.id === id) ?? null, [all, id]);
}

// --- Standings & bracket ----------------------------------------------------

export function useGroups(): GroupTable[] {
  return useSnapshotSlice((s) => s.groups);
}

export function useBracket(): Bracket {
  return useSnapshotSlice((s) => s.bracket);
}

// --- Leaderboards -----------------------------------------------------------

export function useTopScorers(): ScorerLeader[] {
  return useSnapshotSlice((s) => s.topScorers);
}

export function useTopAssists(): AssistLeader[] {
  return useSnapshotSlice((s) => s.topAssists);
}

export function useGoalkeepers(): GoalkeeperLeader[] {
  return useSnapshotSlice((s) => s.goalkeepers);
}

export function usePlayerRatings(): PlayerRatingLeader[] {
  return useSnapshotSlice((s) => s.playerRatings);
}

// --- Rankings / news / reference data --------------------------------------

export function useRankings(): RankingRow[] {
  return useSnapshotSlice((s) => s.rankings);
}

export function useNews(): NewsItem[] {
  return useSnapshotSlice((s) => s.news);
}

export function useTeams(): Team[] {
  return useSnapshotSlice((s) => s.teams);
}

export function useVenues(): Venue[] {
  return useSnapshotSlice((s) => s.venues);
}
