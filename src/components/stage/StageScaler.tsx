"use client";

import { useEffect, useState, type ReactNode } from "react";
import { STAGE } from "@/lib/constants";

/**
 * Renders children inside a fixed 1920×1080 stage and scales the whole thing
 * with a single CSS transform to fit any viewport (1080p, 1440p, 4K…) while
 * preserving 16:9. This is the OBS-friendly approach from DESIGN_SYSTEM §6.3:
 * author once at 1080p, scale deterministically — no reflow, crisp text.
 */
export function StageScaler({
  children,
  letterbox = true,
}: {
  children: ReactNode;
  letterbox?: boolean;
}) {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const fit = () =>
      setScale(Math.min(window.innerWidth / STAGE.W, window.innerHeight / STAGE.H));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  return (
    <div
      className={`fixed inset-0 grid place-items-center ${letterbox ? "bg-void" : ""}`}
    >
      <div
        style={{
          width: STAGE.W,
          height: STAGE.H,
          transform: `scale(${scale})`,
          transformOrigin: "center center",
          willChange: "transform",
        }}
        className="relative shrink-0"
      >
        {children}
      </div>
    </div>
  );
}
