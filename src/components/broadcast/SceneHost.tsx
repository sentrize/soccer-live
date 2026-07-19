"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useStore } from "@/lib/store";
import { SCENE_REGISTRY } from "@/components/scenes/registry";

/**
 * Swaps the active scene's content with a cinematic blur/scale/fade transition.
 * Keyed on the director's `current` scene; camera motion is handled separately
 * by the 3D CameraRig reading the same store.
 */
export function SceneHost() {
  const current = useStore((s) => s.current);
  const reducedMotion = useStore((s) => s.reducedMotion);
  const Scene = SCENE_REGISTRY[current];

  return (
    <div className="absolute inset-0">
      <AnimatePresence mode="wait">
        <motion.div
          key={current}
          className="absolute inset-0"
          initial={{ opacity: 0, filter: "blur(14px)", scale: 1.03 }}
          animate={{ opacity: 1, filter: "blur(0px)", scale: 1 }}
          exit={{ opacity: 0, filter: "blur(10px)", scale: 0.99 }}
          transition={{
            duration: reducedMotion ? 0.2 : 0.6,
            ease: [0.16, 1, 0.3, 1],
          }}
        >
          {Scene ? <Scene /> : null}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
