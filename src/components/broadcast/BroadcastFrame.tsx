"use client";

import dynamic from "next/dynamic";
import { STAGE } from "@/lib/constants";
import { useTournament, useLiveMatches, useNews } from "@/lib/data/hooks";
import { BroadcastHeader } from "./BroadcastHeader";
import { BottomTicker } from "./BottomTicker";
import { GoalOverlay } from "./GoalOverlay";
import { SceneHost } from "./SceneHost";
import { DirectorController } from "./DirectorController";

// The 3D canvas is client-only and code-split off the critical path.
const SceneLoader = dynamic(() => import("@/components/three/SceneLoader"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#0b1120_0%,#05060d_100%)]" />
  ),
});

/**
 * The full composited 1920×1080 broadcast stage: persistent 3D stadium behind,
 * vignette, header, rotating scene content band, bottom ticker, and the goal
 * celebration overlay on top. Drives itself via DirectorController.
 */
export function BroadcastFrame() {
  const tournament = useTournament();
  const liveMatches = useLiveMatches();
  const news = useNews();

  return (
    <div
      className="relative overflow-hidden bg-base text-ink-soft"
      style={{ width: STAGE.W, height: STAGE.H }}
    >
      {/* headless controllers */}
      <DirectorController />

      {/* 3D stadium background */}
      <div className="absolute inset-0 z-0">
        <SceneLoader />
      </div>

      {/* ambient mesh + vignette wash */}
      <div className="pointer-events-none absolute inset-0 z-[1] bg-[image:var(--bg-mesh)] opacity-40 mix-blend-screen" />
      <div className="pointer-events-none absolute inset-0 z-[2] bg-[image:var(--vignette)]" />

      {/* HUD layer */}
      <div className="absolute inset-0 z-10 flex flex-col">
        <BroadcastHeader tournament={tournament} liveCount={liveMatches.length} />
        <main className="relative flex-1">
          <SceneHost />
        </main>
        <BottomTicker news={news} liveMatches={liveMatches} />
      </div>

      {/* goal celebration overlay — above everything */}
      <div className="absolute inset-0 z-30">
        <GoalOverlay />
      </div>
    </div>
  );
}
