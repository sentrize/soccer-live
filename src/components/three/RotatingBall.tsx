"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import * as THREE from "three";
import { useStore } from "@/lib/store";

/**
 * Hero rotating football hovering above the center circle. An icosahedron with
 * a flat-shaded "panel" look, subtle metalness and a gold emissive rim so bloom
 * gives it a halo. drei <Float> handles the hover; useFrame only advances the
 * spin (no allocations).
 */

export function RotatingBall() {
  const ref = useRef<THREE.Mesh>(null);

  useFrame((_, dt) => {
    const m = ref.current;
    if (!m) return;
    const { reducedMotion } = useStore.getState();
    const k = reducedMotion ? 0.3 : 1;
    m.rotation.y += dt * 0.3 * k;
    m.rotation.x += dt * 0.08 * k;
  });

  return (
    <group position={[0, 26, 0]}>
      <Float speed={1.5} rotationIntensity={0.35} floatIntensity={0.7} floatingRange={[-1.2, 1.2]}>
        <mesh ref={ref} castShadow>
          <icosahedronGeometry args={[3.2, 4]} />
          <meshStandardMaterial
            color="#0d1017"
            roughness={0.35}
            metalness={0.15}
            emissive="#ffb800"
            emissiveIntensity={0.42}
            flatShading
          />
        </mesh>
        {/* faint wireframe overlay = panel seams, blooms softly */}
        <mesh scale={1.003}>
          <icosahedronGeometry args={[3.2, 2]} />
          <meshBasicMaterial color="#ffd24a" wireframe transparent opacity={0.18} toneMapped={false} />
        </mesh>
      </Float>
    </group>
  );
}
