"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { eventBus } from "@/lib/events";
import { useStore } from "@/lib/store";
import { getGlowTexture } from "./assets";

/**
 * Pooled firework bursts above the stadium, triggered on eventBus "GOAL".
 *
 * A single preallocated THREE.Points (8 bursts x 300 = 2400 verts). Position /
 * velocity / life / colour live in module-owned typed arrays; a GOAL resets the
 * next burst's slice. useFrame integrates gravity + fades alpha. No per-frame
 * allocation, no geometry recreation, ever. Colours are gold / green / blue and
 * exceed 1.0 so bloom makes them glow.
 */

const BURSTS = 8;
const PER = 300;
const TOTAL = BURSTS * PER;
const GRAVITY = 9;
const MAX_LIFE = 2.4;

const BURST_COLORS = [
  new THREE.Color("#ffb800"), // gold
  new THREE.Color("#26c281"), // green
  new THREE.Color("#3aa0ff"), // blue
  new THREE.Color("#8a5cff"), // purple
];

export function Fireworks() {
  const pointsRef = useRef<THREE.Points>(null);

  // preallocated buffers (module-lifetime via useMemo, disposed on unmount)
  const { geometry, velocities, lifetimes, nextBurst } = useMemo(() => {
    const positions = new Float32Array(TOTAL * 3);
    const colors = new Float32Array(TOTAL * 3);
    const alphas = new Float32Array(TOTAL); // custom attr for fade
    const velocities = new Float32Array(TOTAL * 3);
    const lifetimes = new Float32Array(TOTAL); // remaining life; 0 = dead
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute("aAlpha", new THREE.BufferAttribute(alphas, 1));
    // start fully off-screen / dead
    return { geometry, velocities, lifetimes, nextBurst: { i: 0 } };
  }, []);

  const material = useMemo(() => {
    const tex = getGlowTexture();
    const mat = new THREE.PointsMaterial({
      size: 2.6,
      map: tex,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      sizeAttenuation: true,
    });
    // fold per-particle alpha into the shader
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aAlpha;\nvarying float vAlpha;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAlpha = aAlpha;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vAlpha;")
        .replace(
          "vec4 diffuseColor = vec4( diffuse, opacity );",
          "vec4 diffuseColor = vec4( diffuse, opacity * vAlpha );",
        );
    };
    return mat;
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  // spawn a burst on GOAL
  useEffect(() => {
    const spawn = () => {
      const { reducedMotion } = useStore.getState();
      const slot = nextBurst.i % BURSTS;
      nextBurst.i++;
      const start = slot * PER;
      const pos = geometry.attributes.position.array as Float32Array;
      const col = geometry.attributes.color.array as Float32Array;

      // random launch origin above the bowl
      const ox = (Math.random() - 0.5) * 90;
      const oy = 70 + Math.random() * 35;
      const oz = (Math.random() - 0.5) * 60;
      const c = BURST_COLORS[Math.floor(Math.random() * BURST_COLORS.length)];
      const spread = reducedMotion ? 14 : 24;

      for (let k = 0; k < PER; k++) {
        const idx = start + k;
        pos[idx * 3] = ox;
        pos[idx * 3 + 1] = oy;
        pos[idx * 3 + 2] = oz;
        // spherical velocity
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const sp = spread * (0.4 + Math.random() * 0.6);
        velocities[idx * 3] = Math.sin(phi) * Math.cos(theta) * sp;
        velocities[idx * 3 + 1] = Math.cos(phi) * sp;
        velocities[idx * 3 + 2] = Math.sin(phi) * Math.sin(theta) * sp;
        lifetimes[idx] = MAX_LIFE * (0.7 + Math.random() * 0.3);
        // HDR colour (>1) for bloom
        col[idx * 3] = c.r * 1.6;
        col[idx * 3 + 1] = c.g * 1.6;
        col[idx * 3 + 2] = c.b * 1.6;
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
    };

    const off = eventBus.onType("GOAL", spawn);
    return off;
  }, [geometry, velocities, lifetimes, nextBurst]);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    const pos = geometry.attributes.position.array as Float32Array;
    const alpha = geometry.attributes.aAlpha.array as Float32Array;
    let anyAlive = false;
    for (let i = 0; i < TOTAL; i++) {
      const life = lifetimes[i];
      if (life <= 0) {
        if (alpha[i] !== 0) alpha[i] = 0;
        continue;
      }
      anyAlive = true;
      lifetimes[i] = life - d;
      velocities[i * 3 + 1] -= GRAVITY * d;
      pos[i * 3] += velocities[i * 3] * d;
      pos[i * 3 + 1] += velocities[i * 3 + 1] * d;
      pos[i * 3 + 2] += velocities[i * 3 + 2] * d;
      // drag
      velocities[i * 3] *= 0.98;
      velocities[i * 3 + 2] *= 0.98;
      alpha[i] = Math.max(0, lifetimes[i] / MAX_LIFE);
    }
    if (anyAlive) {
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aAlpha.needsUpdate = true;
    }
  });

  return <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} />;
}
