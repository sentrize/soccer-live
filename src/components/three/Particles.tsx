"use client";

import { Sparkles } from "@react-three/drei";
import { useStore } from "@/lib/store";
import { PALETTE } from "./assets";

/**
 * Ambient atmosphere: floating dust motes filling the bowl volume, plus a
 * tighter gold shimmer near the hero ball. drei <Sparkles> is one draw call
 * each, animated in a vertex shader — cheap and always-on. Counts scale down
 * under reducedMotion. These are ambient only; goal bursts are handled by
 * Fireworks/Confetti.
 */

export function Particles() {
  const reducedMotion = useStore((s) => s.reducedMotion);
  const wideCount = reducedMotion ? 120 : 320;
  const goldCount = reducedMotion ? 30 : 80;

  return (
    <group>
      {/* wide cool dust across the bowl */}
      <Sparkles
        count={wideCount}
        scale={[180, 70, 140]}
        position={[0, 40, 0]}
        size={4}
        speed={reducedMotion ? 0.15 : 0.35}
        noise={1.5}
        opacity={0.5}
        color={PALETTE.neonBlue}
      />
      {/* gold shimmer around the hero ball */}
      <Sparkles
        count={goldCount}
        scale={[22, 18, 22]}
        position={[0, 26, 0]}
        size={5}
        speed={reducedMotion ? 0.1 : 0.3}
        noise={1}
        opacity={0.7}
        color={PALETTE.gold}
      />
    </group>
  );
}
