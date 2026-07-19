"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Instance, Instances } from "@react-three/drei";
import * as THREE from "three";
import { getGlowTexture, PALETTE } from "./assets";
import { useStore } from "@/lib/store";
import { seededRandom } from "@/lib/utils";

/**
 * A handful of glowing billboard icons drifting in depth around the stadium.
 * drei <Instances> = one draw call. Each icon billboards to the camera and
 * bobs on its own phase. Additive + toneMapped=false so bloom lights them.
 * No per-frame allocations: a single module-scope scratch quaternion.
 */

const COUNT = 14;
const _q = new THREE.Quaternion();

type IconData = { base: THREE.Vector3; phase: number; speed: number; amp: number; scale: number };

function Icon({ data }: { data: IconData }) {
  const ref = useRef<THREE.Object3D>(null);
  useFrame((state) => {
    const o = ref.current;
    if (!o) return;
    const { reducedMotion } = useStore.getState();
    const k = reducedMotion ? 0.3 : 1;
    const t = state.clock.elapsedTime;
    o.position.set(
      data.base.x,
      data.base.y + Math.sin(t * data.speed + data.phase) * data.amp * k,
      data.base.z,
    );
    // billboard toward camera
    o.quaternion.copy(state.camera.getWorldQuaternion(_q));
  });
  return <Instance ref={ref} scale={data.scale} />;
}

export function FloatingIcons() {
  const glow = getGlowTexture();
  const icons = useMemo<IconData[]>(() => {
    const rng = seededRandom(0xa11ce);
    return Array.from({ length: COUNT }, () => {
      const angle = rng() * Math.PI * 2;
      const radius = 70 + rng() * 50;
      return {
        base: new THREE.Vector3(
          Math.cos(angle) * radius,
          18 + rng() * 55,
          Math.sin(angle) * radius,
        ),
        phase: rng() * Math.PI * 2,
        speed: 0.3 + rng() * 0.5,
        amp: 2 + rng() * 4,
        scale: 3 + rng() * 4,
      };
    });
  }, []);

  return (
    <Instances limit={COUNT} range={COUNT}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={glow}
        color={PALETTE.gold}
        transparent
        opacity={0.7}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
      {icons.map((data, i) => (
        <Icon key={i} data={data} />
      ))}
    </Instances>
  );
}
