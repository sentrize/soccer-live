"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { seededRandom } from "@/lib/utils";
import { PALETTE } from "./assets";

/**
 * Crowd fill as a single InstancedMesh (~9k boxes) laid across the bowl rake.
 * Per-instance colour comes from a two-block palette (home cool / away warm)
 * plus noise. A subtle bob is done entirely in the vertex shader via a single
 * `uTime` uniform (patched with onBeforeCompile) — zero per-frame CPU work, no
 * per-frame allocations. One draw call.
 */

const COUNT = 9000;
const PITCH_HALF_X = 105 / 2 + 8;
const PITCH_HALF_Z = 68 / 2 + 8;
const CORNER_R = 26;

// rounded-rect perimeter sample (matches Stadium bowl footprint).
// Stores world X in out.x and world Z in out.y.
function perimeterPoint(u: number, out: THREE.Vector2) {
  // ray from center at angle a, intersected with a rounded rectangle by
  // taking the min of the axis-aligned box hit distances (superellipse-ish).
  const a = u * Math.PI * 2;
  const dx = Math.cos(a);
  const dz = Math.sin(a);
  const ex = PITCH_HALF_X + CORNER_R * 0.4;
  const ez = PITCH_HALF_Z + CORNER_R * 0.4;
  const tx = Math.abs(dx) < 1e-4 ? Infinity : ex / Math.abs(dx);
  const tz = Math.abs(dz) < 1e-4 ? Infinity : ez / Math.abs(dz);
  const t = Math.min(tx, tz);
  out.set(dx * t, dz * t);
}

export function Crowd() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const uTime = useRef({ value: 0 });

  const colorBlocks = useMemo(
    () => [new THREE.Color(PALETTE.crowdCool), new THREE.Color("#6e2a3a"), new THREE.Color("#2a3a6e")],
    [],
  );

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const rng = seededRandom(0x51ff00d);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const ring = new THREE.Vector2();

    for (let i = 0; i < COUNT; i++) {
      const u = rng();
      perimeterPoint(u, ring);
      // rake height/depth: v up the stand
      const v = rng();
      const height = 3 + v * 38;
      // push outward proportional to height (rake slope)
      const outward = 1 + v * 0.85;
      const jitterX = (rng() - 0.5) * 2.2;
      const jitterZ = (rng() - 0.5) * 2.2;
      dummy.position.set(ring.x * outward + jitterX, height, ring.y * outward + jitterZ);
      dummy.rotation.set(0, Math.atan2(-ring.x, -ring.y), 0);
      const s = 0.85 + rng() * 0.4;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      // colour: pick a block, tint with noise
      const block = colorBlocks[Math.floor(rng() * colorBlocks.length)];
      col.copy(block);
      const n = 0.55 + rng() * 0.5;
      col.multiplyScalar(n);
      mesh.setColorAt(i, col);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [colorBlocks]);

  // patch the shader for a per-instance vertex bob (no CPU per-frame updates)
  useEffect(() => {
    const mat = matRef.current;
    if (!mat) return;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime.current;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
           uniform float uTime;
           float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
           float ph = hash(instanceMatrix[3].xyz) * 6.2831;
           transformed.y += sin(uTime * 2.2 + ph) * 0.10;`,
        );
    };
    mat.needsUpdate = true;
  }, []);

  // throttle the uniform to ~30 Hz
  const acc = useRef(0);
  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current >= 1 / 30) {
      uTime.current.value += acc.current;
      acc.current = 0;
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, COUNT]}
      frustumCulled={false}
      castShadow={false}
      receiveShadow={false}
    >
      <boxGeometry args={[0.42, 0.62, 0.42]} />
      <meshStandardMaterial ref={matRef} roughness={0.9} metalness={0} vertexColors />
    </instancedMesh>
  );
}
