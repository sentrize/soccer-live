"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { getGlowTexture, PALETTE } from "./assets";

/**
 * Four corner floodlight pylons. Each = a tapered mast + a lamp-bank head whose
 * individual lamps are ONE InstancedMesh of emissive quads (toneMapped=false so
 * bloom flares them), plus a billboard glow sprite for the halo. These lamps
 * only LOOK bright — real illumination comes from the <=6 lights in the scene
 * composition, not from here (a real light per lamp would be 96 lights).
 */

const LAMPS_PER_HEAD = 24; // 6 x 4 grid
const COLS = 6;
const ROWS = 4;

// corner positions (outside the bowl), mast top height
const CORNERS: [number, number][] = [
  [82, 58],
  [-82, 58],
  [82, -58],
  [-82, -58],
];
const MAST_H = 56;

function Pylon({ x, z }: { x: number; z: number }) {
  const instRef = useRef<THREE.InstancedMesh>(null);
  const glow = getGlowTexture();

  // face the head toward pitch center
  const yaw = Math.atan2(-x, -z);

  useLayoutEffect(() => {
    const mesh = instRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    let i = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        dummy.position.set((c - (COLS - 1) / 2) * 0.7, (r - (ROWS - 1) / 2) * 0.7, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i++, dummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <group position={[x, 0, z]} rotation={[0, yaw, 0]}>
      {/* mast */}
      <mesh position={[0, MAST_H / 2, 0]} castShadow>
        <cylinderGeometry args={[0.6, 1.4, MAST_H, 8]} />
        <meshStandardMaterial color="#0b0e16" roughness={0.5} metalness={0.7} />
      </mesh>
      {/* head backing */}
      <group position={[0, MAST_H, 2]}>
        <mesh castShadow>
          <boxGeometry args={[5, 3.4, 0.6]} />
          <meshStandardMaterial color="#05070d" roughness={0.4} metalness={0.8} />
        </mesh>
        {/* emissive lamp array */}
        <instancedMesh
          ref={instRef}
          args={[undefined, undefined, LAMPS_PER_HEAD]}
          position={[0, 0, 0.4]}
        >
          <planeGeometry args={[0.55, 0.55]} />
          <meshBasicMaterial color={PALETTE.lamp} toneMapped={false} />
        </instancedMesh>
        {/* billboard glow halo */}
        <sprite scale={[16, 16, 1]} position={[0, 0, 1]}>
          <spriteMaterial
            map={glow}
            color={PALETTE.lamp}
            transparent
            opacity={0.8}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </sprite>
      </group>
    </group>
  );
}

export function Floodlights() {
  const pylons = useMemo(() => CORNERS, []);
  return (
    <group>
      {pylons.map(([x, z], i) => (
        <Pylon key={i} x={x} z={z} />
      ))}
    </group>
  );
}
