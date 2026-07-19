import { useStore } from "./index";
import type { SceneId } from "./scenes";

/**
 * The single RAF loop that drives the scene director. Uses performance.now()
 * for monotonic scheduling (safe across backgrounded OBS tabs / clock changes).
 * Start once on the client; returns a teardown.
 */
export function startDirectorLoop(): () => void {
  let rafId = 0;
  let stopped = false;

  const frame = () => {
    if (stopped) return;
    useStore.getState().tick(performance.now());
    rafId = requestAnimationFrame(frame);
  };
  rafId = requestAnimationFrame(frame);

  return () => {
    stopped = true;
    cancelAnimationFrame(rafId);
  };
}

/**
 * Wire operator keyboard shortcuts for manual control (off-air, not captured
 * by OBS). The goal → celebration-overlay bridge lives in `useBroadcastData`,
 * so it is intentionally NOT duplicated here. Returns a teardown.
 */
export function wireDirector(): () => void {
  const sceneKeyMap: Record<string, SceneId> = {
    "1": "global-dashboard",
    "2": "live-match",
    "3": "multi-live",
    "4": "todays-matches",
    "5": "group-tables",
    "6": "bracket",
    "7": "top-scorers",
    "8": "live-stats",
    "9": "world-map",
  };

  const onKey = (ev: KeyboardEvent) => {
    const st = useStore.getState();
    const now = performance.now();
    if (ev.code === "Space") {
      ev.preventDefault();
      st.togglePause();
    } else if (ev.key === "ArrowRight") {
      st.goNext(now);
    } else if (ev.key.toLowerCase() === "p") {
      st.togglePin();
    } else if (sceneKeyMap[ev.key]) {
      st.forceScene(sceneKeyMap[ev.key], now);
    }
  };

  window.addEventListener("keydown", onKey);

  return () => {
    window.removeEventListener("keydown", onKey);
  };
}
