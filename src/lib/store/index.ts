import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import type { Match } from "@/lib/types";
import { eventBus } from "@/lib/events";
import {
  CAMERA_PRESETS,
  dwellFor,
  pickNext,
  SCENE_BY_ID,
  type CameraPreset,
  type FeedSummary,
  type SceneId,
} from "./scenes";

export type DirectorPhase = "BOOT" | "PLAYING" | "TRANSITIONING" | "PAUSED";

const TRANSITION_MS = 900;
const GOAL_OVERLAY_MS = 9000;

const EMPTY_FEED: FeedSummary = {
  liveCount: 0,
  upcomingSoon: false,
  recentGoal: false,
  hasGroups: false,
  hasBracket: false,
  hasScorers: false,
  hasVenues: false,
  teamCount: 0,
};

export interface GoalPayload {
  matchId: string;
  team: "home" | "away";
  match: Match;
  scorer?: string;
  minute?: number;
  at: number;
}

interface BroadcastStore {
  // ---- director ----
  phase: DirectorPhase;
  current: SceneId;
  previous: SceneId | null;
  cameraFrom: keyof typeof CAMERA_PRESETS;
  cameraTo: keyof typeof CAMERA_PRESETS;
  transitionProgress: number; // 0..1
  transitionStart: number;
  sceneEnteredAt: number;
  dwellDeadline: number;
  history: SceneId[];
  lastShownAt: Partial<Record<SceneId, number>>;
  rngSeed: number;
  pinned: boolean;

  // ---- clock / feed ----
  nowMs: number;
  feed: FeedSummary;

  // ---- config ----
  reducedMotion: boolean;
  quality: "1080p" | "4k";

  // ---- goal overlay ----
  goal: GoalPayload | null;

  // ---- actions ----
  start: (now: number) => void;
  tick: (now: number) => void;
  goNext: (now: number) => void;
  forceScene: (id: SceneId, now: number) => void;
  togglePause: () => void;
  togglePin: () => void;
  setFeed: (feed: FeedSummary) => void;
  setReducedMotion: (v: boolean) => void;
  setQuality: (q: "1080p" | "4k") => void;
  showGoal: (g: GoalPayload) => void;
  clearGoal: () => void;
}

export const useStore = create<BroadcastStore>()(
  subscribeWithSelector((set, get) => ({
    phase: "BOOT",
    current: "global-dashboard",
    previous: null,
    cameraFrom: "broadcast",
    cameraTo: "broadcast",
    transitionProgress: 1,
    transitionStart: 0,
    sceneEnteredAt: 0,
    dwellDeadline: 0,
    history: ["global-dashboard"],
    lastShownAt: {},
    rngSeed: 0x9e3779b1,
    pinned: false,

    nowMs: 0,
    feed: EMPTY_FEED,

    reducedMotion: false,
    quality: "1080p",

    goal: null,

    start: (now) =>
      set({
        phase: "PLAYING",
        current: "global-dashboard",
        previous: null,
        cameraTo: "broadcast",
        cameraFrom: "broadcast",
        transitionProgress: 1,
        sceneEnteredAt: now,
        dwellDeadline: now + dwellFor("global-dashboard"),
        nowMs: now,
      }),

    tick: (now) => {
      const st = get();
      // Always advance the wall clock (drives on-air clocks).
      if (now - st.nowMs >= 200) set({ nowMs: now });

      // Auto-dismiss goal overlay. `goal.at` is wall-clock (Date.now()) while
      // `now` here is performance.now() — compare against the matching clock.
      if (st.goal && Date.now() - st.goal.at > GOAL_OVERLAY_MS) set({ goal: null });

      if (st.phase === "PAUSED") return;

      if (st.phase === "BOOT") {
        get().start(now);
        return;
      }

      if (st.phase === "TRANSITIONING") {
        const dur = st.reducedMotion ? 350 : TRANSITION_MS;
        const p = Math.min(1, (now - st.transitionStart) / dur);
        if (p >= 1) {
          set({ phase: "PLAYING", transitionProgress: 1 });
        } else {
          set({ transitionProgress: p });
        }
        return;
      }

      if (st.phase === "PLAYING" && !st.pinned && now >= st.dwellDeadline) {
        get().goNext(now);
      }
    },

    goNext: (now) => {
      const st = get();
      const next = pickNext(
        { current: st.current, history: st.history, lastShownAt: st.lastShownAt, rngSeed: st.rngSeed },
        st.feed,
        now,
      );
      if (next === st.current) {
        set({ dwellDeadline: now + dwellFor(next) });
        return;
      }
      const cameraFrom = SCENE_BY_ID[st.current].camera;
      const cameraTo = SCENE_BY_ID[next].camera;
      set({
        previous: st.current,
        current: next,
        cameraFrom,
        cameraTo,
        transitionStart: now,
        transitionProgress: 0,
        phase: "TRANSITIONING",
        sceneEnteredAt: now,
        dwellDeadline: now + dwellFor(next),
        history: [...st.history, next].slice(-6),
        lastShownAt: { ...st.lastShownAt, [next]: now },
        rngSeed: (st.rngSeed + 0x6d2b79f5) >>> 0,
      });
      eventBus.emit({ type: "SCENE_CHANGE", sceneId: next, cameraPreset: cameraTo });
    },

    forceScene: (id, now) => {
      const st = get();
      if (id === st.current) return;
      const cameraFrom = SCENE_BY_ID[st.current].camera;
      const cameraTo = SCENE_BY_ID[id].camera;
      set({
        previous: st.current,
        current: id,
        cameraFrom,
        cameraTo,
        transitionStart: now,
        transitionProgress: 0,
        phase: "TRANSITIONING",
        sceneEnteredAt: now,
        dwellDeadline: now + dwellFor(id),
        history: [...st.history, id].slice(-6),
        lastShownAt: { ...st.lastShownAt, [id]: now },
      });
      eventBus.emit({ type: "SCENE_CHANGE", sceneId: id, cameraPreset: cameraTo });
    },

    togglePause: () =>
      set((st) => ({ phase: st.phase === "PAUSED" ? "PLAYING" : "PAUSED" })),

    togglePin: () => set((st) => ({ pinned: !st.pinned })),

    setFeed: (feed) => set({ feed }),
    setReducedMotion: (reducedMotion) => set({ reducedMotion }),
    setQuality: (quality) => set({ quality }),

    showGoal: (g) => set({ goal: g }),
    clearGoal: () => set({ goal: null }),
  })),
);

/** Resolve an interpolated camera for the current director state. */
export function resolveCamera(): {
  from: CameraPreset;
  to: CameraPreset;
  t: number;
} {
  const st = useStore.getState();
  return {
    from: CAMERA_PRESETS[st.cameraFrom],
    to: CAMERA_PRESETS[st.cameraTo],
    t: st.phase === "TRANSITIONING" ? st.transitionProgress : 1,
  };
}
