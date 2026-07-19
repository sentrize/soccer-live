"use client";

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { resolveCamera, useStore } from "@/lib/store";

/**
 * Pure consumer of the scene director. Every frame it reads resolveCamera()
 * (from / to / t) via the non-reactive store getter, eases the blend, and damps
 * the camera position + look target + fov toward it. On top of the director
 * target it layers a subtle, continuous idle orbit + vertical bob so the shot
 * is never dead-still, matching the broadcast "always breathing" feel.
 *
 * Frame-rate independent via THREE.MathUtils.damp (exponential smoothing) so it
 * stays smooth even when OBS drops frames. NEVER allocates inside useFrame.
 */

// module-scope scratch — allocated once, never inside the frame loop
const _pos = new THREE.Vector3();
const _tgt = new THREE.Vector3();
const _curTgt = new THREE.Vector3(0, 2, 0);

// smoothstep ease for the director blend
function ease(t: number) {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

export function CameraRig() {
  useFrame((state, dt) => {
    // clamp dt so a long stall (tab hidden) can't teleport the camera
    const d = Math.min(dt, 0.05);
    const cam = state.camera as THREE.PerspectiveCamera;
    const time = state.clock.elapsedTime;

    const { from, to, t } = resolveCamera();
    const { reducedMotion } = useStore.getState();
    const k = reducedMotion ? 0.25 : 1;
    const e = ease(t);

    // --- blended director target (from -> to) ---
    const px = THREE.MathUtils.lerp(from.pos[0], to.pos[0], e);
    const py = THREE.MathUtils.lerp(from.pos[1], to.pos[1], e);
    const pz = THREE.MathUtils.lerp(from.pos[2], to.pos[2], e);
    const tx = THREE.MathUtils.lerp(from.target[0], to.target[0], e);
    const ty = THREE.MathUtils.lerp(from.target[1], to.target[1], e);
    const tz = THREE.MathUtils.lerp(from.target[2], to.target[2], e);
    const fov = THREE.MathUtils.lerp(from.fov, to.fov, e);

    // --- continuous idle life: gentle orbit sway + vertical breathing ---
    // Slow (period ~48s) so it reads as a cinematic drift, not a spin.
    const sway = Math.sin(time * 0.13) * 6 * k;
    const swayZ = Math.cos(time * 0.11) * 3.5 * k;
    const bob = Math.sin(time * 0.19) * 2.2 * k;
    const tgtBob = Math.sin(time * 0.17 + 1.3) * 0.6 * k;

    _pos.set(px + sway, py + bob, pz + swayZ);
    _tgt.set(tx, ty + tgtBob, tz);

    // --- damp position (cinematic ~1.8, snappier when transitioning) ---
    const posLambda = t < 1 ? 3.2 : 1.8;
    cam.position.x = THREE.MathUtils.damp(cam.position.x, _pos.x, posLambda, d);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, _pos.y, posLambda, d);
    cam.position.z = THREE.MathUtils.damp(cam.position.z, _pos.z, posLambda, d);

    // --- damp the look target (leads position slightly) then lookAt ---
    _curTgt.x = THREE.MathUtils.damp(_curTgt.x, _tgt.x, posLambda + 1.2, d);
    _curTgt.y = THREE.MathUtils.damp(_curTgt.y, _tgt.y, posLambda + 1.2, d);
    _curTgt.z = THREE.MathUtils.damp(_curTgt.z, _tgt.z, posLambda + 1.2, d);
    cam.lookAt(_curTgt);

    // --- damp fov; only touch the projection matrix when it actually moves ---
    const nextFov = THREE.MathUtils.damp(cam.fov, fov, 2.4, d);
    if (Math.abs(nextFov - cam.fov) > 0.001) {
      cam.fov = nextFov;
      cam.updateProjectionMatrix();
    }
  });

  return null;
}
