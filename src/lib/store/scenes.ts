import { seededRandom } from "@/lib/utils";

/** All rotating scenes. `goal-replay` is interrupt-only (never auto-picked). */
export type SceneId =
  | "global-dashboard"
  | "live-match"
  | "multi-live"
  | "todays-matches"
  | "group-tables"
  | "bracket"
  | "top-scorers"
  | "golden-boot"
  | "live-stats"
  | "team-comparison"
  | "match-prediction"
  | "venue"
  | "player-spotlight"
  | "historical"
  | "world-map";

/** Named cinematic camera positions around the stadium (world units, pitch at origin). */
export type CameraPreset = {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
};

export const CAMERA_PRESETS: Record<string, CameraPreset> = {
  establish: { pos: [0, 95, 135], target: [0, 0, 0], fov: 38 },
  broadcast: { pos: [72, 34, 92], target: [0, 2, 0], fov: 34 },
  lowGoal: { pos: [0, 9, 82], target: [0, 4, 0], fov: 40 },
  orbitL: { pos: [-98, 46, 78], target: [0, 2, 0], fov: 36 },
  orbitR: { pos: [98, 46, 78], target: [0, 2, 0], fov: 36 },
  center: { pos: [0, 58, 104], target: [0, 2, 0], fov: 34 },
  high: { pos: [44, 118, 96], target: [0, 0, 0], fov: 40 },
  punchIn: { pos: [0, 16, 58], target: [0, 6, 0], fov: 30 },
};

export interface FeedSummary {
  liveCount: number;
  upcomingSoon: boolean; // a kickoff within ~30 min
  recentGoal: boolean; // a goal within last ~2 min
  hasGroups: boolean;
  hasBracket: boolean;
  hasScorers: boolean;
  hasVenues: boolean;
  teamCount: number;
}

export interface SceneDef {
  id: SceneId;
  label: string;
  baseWeight: number;
  minDwellMs: number;
  maxDwellMs: number;
  cooldownMs: number;
  camera: keyof typeof CAMERA_PRESETS;
  /** Eligibility gate. */
  requires: (f: FeedSummary) => boolean;
  /** Live-weighting multiplier. */
  live: (f: FeedSummary) => number;
}

const s = (n: number) => n * 1000;

export const SCENES: SceneDef[] = [
  {
    id: "global-dashboard",
    label: "Global Dashboard",
    baseWeight: 10,
    minDwellMs: s(28),
    maxDwellMs: s(34),
    cooldownMs: s(20),
    camera: "broadcast",
    requires: () => true,
    live: () => 1,
  },
  {
    id: "live-match",
    label: "Live Match",
    baseWeight: 10,
    minDwellMs: s(28),
    maxDwellMs: s(40),
    cooldownMs: s(18),
    camera: "lowGoal",
    requires: (f) => f.liveCount >= 1,
    live: (f) => (f.liveCount >= 1 ? 3 : 0),
  },
  {
    id: "multi-live",
    label: "Live Scores",
    baseWeight: 8,
    minDwellMs: s(28),
    maxDwellMs: s(36),
    cooldownMs: s(40),
    camera: "high",
    requires: (f) => f.liveCount >= 2,
    live: (f) => (f.liveCount >= 2 ? 2.5 : 0),
  },
  {
    id: "todays-matches",
    label: "Today's Matches",
    baseWeight: 5,
    minDwellMs: s(24),
    maxDwellMs: s(30),
    cooldownMs: s(60),
    camera: "center",
    requires: () => true,
    live: (f) => (f.liveCount === 0 ? 1.6 : 0.8),
  },
  {
    id: "group-tables",
    label: "Group Tables",
    baseWeight: 6,
    minDwellMs: s(28),
    maxDwellMs: s(36),
    cooldownMs: s(55),
    camera: "orbitL",
    requires: (f) => f.hasGroups,
    live: () => 1,
  },
  {
    id: "bracket",
    label: "Tournament Bracket",
    baseWeight: 6,
    minDwellMs: s(26),
    maxDwellMs: s(34),
    cooldownMs: s(70),
    camera: "high",
    requires: (f) => f.hasBracket,
    live: () => 1,
  },
  {
    id: "top-scorers",
    label: "Top Scorers",
    baseWeight: 5,
    minDwellMs: s(22),
    maxDwellMs: s(30),
    cooldownMs: s(90),
    camera: "orbitR",
    requires: (f) => f.hasScorers,
    live: () => 1,
  },
  {
    id: "golden-boot",
    label: "Golden Boot Race",
    baseWeight: 4,
    minDwellMs: s(20),
    maxDwellMs: s(28),
    cooldownMs: s(120),
    camera: "center",
    requires: (f) => f.hasScorers,
    live: () => 1,
  },
  {
    id: "live-stats",
    label: "Live Statistics",
    baseWeight: 5,
    minDwellMs: s(24),
    maxDwellMs: s(32),
    cooldownMs: s(60),
    camera: "broadcast",
    requires: (f) => f.liveCount >= 1,
    live: (f) => (f.liveCount >= 1 ? 1.8 : 0),
  },
  {
    id: "team-comparison",
    label: "Team Comparison",
    baseWeight: 4,
    minDwellMs: s(22),
    maxDwellMs: s(30),
    cooldownMs: s(90),
    camera: "center",
    requires: (f) => f.teamCount >= 2,
    live: () => 1,
  },
  {
    id: "match-prediction",
    label: "Match Prediction",
    baseWeight: 4,
    minDwellMs: s(20),
    maxDwellMs: s(28),
    cooldownMs: s(90),
    camera: "broadcast",
    requires: () => true,
    live: (f) => (f.upcomingSoon ? 1.8 : 0.6),
  },
  {
    id: "venue",
    label: "Venue Information",
    baseWeight: 3,
    minDwellMs: s(20),
    maxDwellMs: s(26),
    cooldownMs: s(120),
    camera: "establish",
    requires: (f) => f.hasVenues,
    live: () => 1,
  },
  {
    id: "player-spotlight",
    label: "Player Spotlight",
    baseWeight: 4,
    minDwellMs: s(20),
    maxDwellMs: s(28),
    cooldownMs: s(120),
    camera: "punchIn",
    requires: (f) => f.hasScorers,
    live: () => 1,
  },
  {
    id: "historical",
    label: "Historical Records",
    baseWeight: 3,
    minDwellMs: s(20),
    maxDwellMs: s(26),
    cooldownMs: s(150),
    camera: "establish",
    requires: () => true,
    live: () => 1,
  },
  {
    id: "world-map",
    label: "Match Locations",
    baseWeight: 3,
    minDwellMs: s(20),
    maxDwellMs: s(26),
    cooldownMs: s(150),
    camera: "high",
    requires: (f) => f.hasVenues,
    live: () => 1,
  },
];

export const SCENE_BY_ID: Record<SceneId, SceneDef> = Object.fromEntries(
  SCENES.map((d) => [d.id, d]),
) as Record<SceneId, SceneDef>;

export interface PickState {
  current: SceneId;
  history: SceneId[]; // last ~6
  lastShownAt: Partial<Record<SceneId, number>>;
  rngSeed: number;
}

/** Weighted, deterministic next-scene selection biased toward live action. */
export function pickNext(state: PickState, feed: FeedSummary, now: number): SceneId {
  const eligible = SCENES.filter(
    (def) =>
      def.id !== state.current &&
      def.requires(feed) &&
      now - (state.lastShownAt[def.id] ?? -Infinity) >= def.cooldownMs,
  );

  const pool = eligible.length ? eligible : SCENES.filter((d) => d.id !== state.current && d.requires(feed));
  if (!pool.length) return state.current;

  const scored = pool.map((def) => {
    const liveMul = def.live(feed);
    const recency = state.history.includes(def.id) ? 0.15 : 1;
    return { id: def.id, w: Math.max(0, def.baseWeight * liveMul * recency) };
  });

  const total = scored.reduce((a, b) => a + b.w, 0);
  if (total <= 0) return pool[0].id;

  const rng = seededRandom(state.rngSeed);
  let r = rng() * total;
  for (const item of scored) {
    r -= item.w;
    if (r <= 0) return item.id;
  }
  return scored[scored.length - 1].id;
}

/** Dwell time for a scene (its min, giving a consistent ~30s cadence with variance). */
export function dwellFor(id: SceneId): number {
  const def = SCENE_BY_ID[id];
  return Math.round((def.minDwellMs + def.maxDwellMs) / 2);
}
