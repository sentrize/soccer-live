"use client";

import { useEffect, useRef, useState } from "react";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { eventBus } from "@/lib/events";
import { useStore } from "@/lib/store";

/**
 * Single EffectComposer at scene root. HDR bloom is the workhorse (anything with
 * emissive/colour > 1 and toneMapped=false opts in — floodlights, neon rim, LED,
 * ball, fireworks, sparkles). A vignette frames the shot.
 *
 * On GOAL the bloom intensity briefly boosts for the celebration. We drive this
 * with state (not an effect ref): passing a `ref` to <Bloom> crashes under
 * React 19 + @react-three/postprocessing, so we re-render the composer on the
 * (infrequent) goal boundary instead.
 */

const BLOOM_BASE = 1.1;
const BLOOM_PEAK = 1.9;

export function PostFX() {
  const quality = useStore((s) => s.quality);
  const is4k = quality === "4k";

  const [boost, setBoost] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const off = eventBus.onType("GOAL", () => {
      setBoost(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setBoost(false), 1400);
    });
    return () => {
      off();
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return (
    <EffectComposer multisampling={is4k ? 0 : 4}>
      <Bloom
        mipmapBlur
        intensity={boost ? BLOOM_PEAK : BLOOM_BASE}
        luminanceThreshold={0.82}
        luminanceSmoothing={0.3}
        radius={0.74}
      />
      <Vignette offset={0.3} darkness={0.62} />
    </EffectComposer>
  );
}
