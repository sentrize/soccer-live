/**
 * ============================================================================
 * React Query key factory
 * ============================================================================
 * All hooks read a SINGLE pushed query (`qk.snapshot`) and derive slices via
 * `select`. The finer keys exist for detail routes / cache-invalidation
 * ergonomics. Keys are `as const` tuples so React Query dedupes correctly.
 */

export const qk = {
  /** The one authoritative snapshot every scene reads from. */
  snapshot: ["snapshot"] as const,

  tournament: ["tournament"] as const,
  live: ["matches", "live"] as const,
  upcoming: ["matches", "upcoming"] as const,
  finished: ["matches", "finished"] as const,
  match: (id: string) => ["match", id] as const,

  groups: ["groups"] as const,
  bracket: ["bracket"] as const,

  topScorers: ["leaders", "scorers"] as const,
  topAssists: ["leaders", "assists"] as const,
  goalkeepers: ["leaders", "goalkeepers"] as const,
  playerRatings: ["leaders", "ratings"] as const,

  rankings: ["rankings"] as const,
  news: ["news"] as const,
  teams: ["teams"] as const,
  team: (id: string) => ["team", id] as const,
  venues: ["venues"] as const,
} as const;

export type QueryKeys = typeof qk;
