"use client";

import { useEffect } from "react";
import { useBroadcastData } from "@/lib/data/useBroadcastData";
import { startDirectorLoop, wireDirector } from "@/lib/store/loop";

/**
 * Headless controller mounted once inside the broadcast/dashboard shell.
 * - runs the data heartbeat (sim → React Query → feed summary → goal overlay)
 * - starts the single RAF loop that drives the scene director
 * - wires operator keyboard shortcuts
 * Renders nothing.
 */
export function DirectorController() {
  useBroadcastData();

  useEffect(() => {
    const stopLoop = startDirectorLoop();
    const unwire = wireDirector();
    return () => {
      stopLoop();
      unwire();
    };
  }, []);

  return null;
}
