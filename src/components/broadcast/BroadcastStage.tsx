"use client";

import dynamic from "next/dynamic";
import { StageScaler } from "@/components/stage/StageScaler";

// The whole data-driven broadcast frame is client-only: the simulation is
// time-seeded, so a server prerender would never match the client's first
// paint (hydration mismatch). This is a long-lived kiosk — SSR adds nothing.
const BroadcastFrame = dynamic(
  () => import("./BroadcastFrame").then((m) => m.BroadcastFrame),
  {
    ssr: false,
    loading: () => (
      <div
        className="grid place-items-center bg-[radial-gradient(ellipse_at_center,#0b1120_0%,#05060d_100%)]"
        style={{ width: 1920, height: 1080 }}
      >
        <div className="font-display text-display-2 uppercase tracking-widest text-ink-mute">
          Football World Cup Live
        </div>
      </div>
    ),
  },
);

export function BroadcastStage() {
  return (
    <StageScaler>
      <BroadcastFrame />
    </StageScaler>
  );
}
