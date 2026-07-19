"use client";

import { Suspense, useEffect, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useStore } from "@/lib/store";
import { CameraRig } from "./CameraRig";
import { Stadium } from "./Stadium";
import { Pitch } from "./Pitch";
import { Floodlights } from "./Floodlights";
import { Crowd } from "./Crowd";
import { RotatingBall } from "./RotatingBall";
import { FloatingIcons } from "./FloatingIcons";
import { Particles } from "./Particles";
import { Fireworks } from "./Fireworks";
import { Confetti } from "./Confetti";
import { PostFX } from "./PostFX";
import { disposeAll, PALETTE } from "./assets";

// once, module scope — correct colour pipeline for r3f
THREE.ColorManagement.enabled = true;

/**
 * The single persistent Canvas for the cinematic stadium. Never remounted while
 * live. Composes the whole scene: director-driven camera, procedural stadium,
 * pitch, floodlights, crowd, hero ball, floating icons, ambient particles,
 * goal fireworks/confetti, and the post stack. Fog + a <=6-light rig give the
 * dark broadcast look.
 */

// ≤ 6 real lights. Everything else is emissive + bloom.
function LightRig() {
  const keyRef = useRef<THREE.SpotLight>(null);
  const targetRef = useRef<THREE.Object3D>(null);

  useEffect(() => {
    if (keyRef.current && targetRef.current) {
      keyRef.current.target = targetRef.current;
    }
  }, []);

  return (
    <>
      <ambientLight intensity={0.14} color="#1a2138" />
      <hemisphereLight args={["#2a3a6e", "#0a0a0f", 0.35]} />

      {/* key light — the only shadow caster */}
      <object3D ref={targetRef} position={[0, 0, 0]} />
      <spotLight
        ref={keyRef}
        position={[0, 130, 20]}
        angle={0.55}
        penumbra={0.7}
        intensity={2.6}
        distance={420}
        color="#dfeaff"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-near={20}
        shadow-camera-far={260}
      />

      {/* two cool corner fills — no shadows */}
      <spotLight
        position={[90, 70, 70]}
        angle={0.8}
        penumbra={0.85}
        intensity={1.1}
        distance={360}
        color="#bcd0ff"
      />
      <spotLight
        position={[-90, 70, -70]}
        angle={0.8}
        penumbra={0.85}
        intensity={1.1}
        distance={360}
        color="#bcd0ff"
      />

      {/* gold grazing rim from the sideline */}
      <directionalLight position={[0, 12, 120]} intensity={0.8} color="#ffd27a" />
    </>
  );
}

/** Context-loss guard + final GPU teardown. Keeps a 24/7 stream self-healing. */
function StabilityGuards() {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const canvas = gl.domElement;
    const onLost = (e: Event) => {
      e.preventDefault(); // MANDATORY for the browser to attempt restore
    };
    const onRestored = () => invalidate();
    canvas.addEventListener("webglcontextlost", onLost, false);
    canvas.addEventListener("webglcontextrestored", onRestored, false);
    return () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
    };
  }, [gl, invalidate]);

  // pause the loop when the tab/OBS source is hidden; resume on visible
  const setFrameloop = useThree((s) => s.setFrameloop);
  useEffect(() => {
    const onVis = () => setFrameloop(document.visibilityState === "hidden" ? "never" : "always");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [setFrameloop]);

  // final teardown: release the context + shared GPU pool
  useEffect(() => {
    return () => {
      disposeAll();
      gl.dispose();
      gl.forceContextLoss();
    };
  }, [gl]);

  return null;
}

export default function BroadcastScene() {
  const quality = useStore((s) => s.quality);
  const dprMax = quality === "4k" ? 1 : 1.75;

  return (
    <div className="absolute inset-0">
      <Canvas
        gl={{
          antialias: false,
          powerPreference: "high-performance",
          stencil: false,
          depth: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
        }}
        dpr={[1, dprMax]}
        shadows="soft"
        frameloop="always"
        camera={{ fov: 34, near: 1, far: 900, position: [72, 34, 92] }}
      >
        <color attach="background" args={[PALETTE.bg]} />
        <fog attach="fog" args={[PALETTE.fog, 110, 460]} />

        <StabilityGuards />
        <CameraRig />
        <LightRig />

        <Suspense fallback={null}>
          <Stadium />
          <Pitch />
          <Floodlights />
          <Crowd />
          {/* BISECT */}
          <RotatingBall />
          <FloatingIcons />
          <Particles />
          <Fireworks />
          <Confetti />
        </Suspense>

        <PostFX />
      </Canvas>
    </div>
  );
}
