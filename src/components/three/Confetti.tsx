"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { eventBus } from "@/lib/events";
import { useStore } from "@/lib/store";

/**
 * Pooled instanced confetti. On GOAL, a slice of the pool is spawned near the
 * top of the bowl; each piece falls under gravity, tumbles on two axes, drifts,
 * flutters, and fades near the end of its life. One InstancedMesh = one draw
 * call. All per-instance state lives in plain typed arrays; useFrame rebuilds
 * matrices with a single module-scope scratch object — no allocations.
 */

const COUNT = 600;
const GRAVITY = 7;
const MAX_LIFE = 4.5;

const _obj = new THREE.Object3D();
const _color = new THREE.Color();
const CONFETTI_COLORS = ["#ffb800", "#26c281", "#3aa0ff", "#8a5cff", "#ff5470", "#eef5ff"];

export function Confetti() {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const state = useMemo(() => {
    return {
      px: new Float32Array(COUNT),
      py: new Float32Array(COUNT),
      pz: new Float32Array(COUNT),
      vx: new Float32Array(COUNT),
      vy: new Float32Array(COUNT),
      vz: new Float32Array(COUNT),
      rot: new Float32Array(COUNT),
      rotSpeed: new Float32Array(COUNT),
      tumble: new Float32Array(COUNT),
      life: new Float32Array(COUNT), // 0 = dead
      cursor: { i: 0 },
    };
  }, []);

  const geometry = useMemo(() => new THREE.PlaneGeometry(0.5, 0.75), []);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
        transparent: true,
        toneMapped: false,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  // init all instances hidden, assign stable colours
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < COUNT; i++) {
      _obj.position.set(0, -9999, 0);
      _obj.scale.setScalar(0);
      _obj.updateMatrix();
      mesh.setMatrixAt(i, _obj.matrix);
      _color.set(CONFETTI_COLORS[i % CONFETTI_COLORS.length]);
      mesh.setColorAt(i, _color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);

  // spawn on GOAL
  useEffect(() => {
    const spawn = () => {
      const { reducedMotion } = useStore.getState();
      const batch = reducedMotion ? 120 : 260;
      for (let n = 0; n < batch; n++) {
        const i = state.cursor.i % COUNT;
        state.cursor.i++;
        state.px[i] = (Math.random() - 0.5) * 110;
        state.py[i] = 60 + Math.random() * 20;
        state.pz[i] = (Math.random() - 0.5) * 74;
        state.vx[i] = (Math.random() - 0.5) * 6;
        state.vy[i] = -(2 + Math.random() * 3);
        state.vz[i] = (Math.random() - 0.5) * 6;
        state.rot[i] = Math.random() * Math.PI * 2;
        state.rotSpeed[i] = (Math.random() - 0.5) * 6;
        state.tumble[i] = Math.random() * Math.PI * 2;
        state.life[i] = MAX_LIFE * (0.7 + Math.random() * 0.3);
      }
    };
    const off = eventBus.onType("GOAL", spawn);
    return off;
  }, [state]);

  useFrame((s, dt) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const d = Math.min(dt, 0.05);
    const t = s.clock.elapsedTime;
    let dirty = false;
    for (let i = 0; i < COUNT; i++) {
      const life = state.life[i];
      if (life <= 0) continue;
      dirty = true;
      state.life[i] = life - d;
      state.vy[i] -= GRAVITY * d * 0.35; // gentle terminal fall
      state.px[i] += (state.vx[i] + Math.sin(t * 3 + i) * 1.2) * d;
      state.py[i] += state.vy[i] * d;
      state.pz[i] += (state.vz[i] + Math.cos(t * 2.5 + i) * 1.2) * d;
      state.rot[i] += state.rotSpeed[i] * d;
      state.tumble[i] += state.rotSpeed[i] * 0.7 * d;

      const fade = Math.min(1, state.life[i] / 0.8);
      const scale = life <= 0 ? 0 : 0.9 * fade + 0.1;
      _obj.position.set(state.px[i], state.py[i], state.pz[i]);
      _obj.rotation.set(state.tumble[i], state.rot[i], state.rot[i] * 0.5);
      _obj.scale.set(scale, scale, scale);
      _obj.updateMatrix();
      mesh.setMatrixAt(i, _obj.matrix);

      if (state.life[i] <= 0) {
        _obj.position.set(0, -9999, 0);
        _obj.scale.setScalar(0);
        _obj.updateMatrix();
        mesh.setMatrixAt(i, _obj.matrix);
      }
    }
    if (dirty) mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, COUNT]}
      frustumCulled={false}
    />
  );
}
