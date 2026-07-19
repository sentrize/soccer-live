"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { PALETTE } from "./assets";

/**
 * The pitch: a single plane textured with a CanvasTexture drawn ONCE (mow
 * stripes, white markings, center circle, penalty boxes). A second emissive map
 * of just the white lines makes them "pop" under the floodlights. Both textures
 * are disposed on unmount — a CanvasTexture that leaks is a classic 24/7 GPU
 * memory bug.
 */

const PITCH_W = 105;
const PITCH_H = 68;

function drawPitch(emissiveOnly: boolean): HTMLCanvasElement {
  const W = 2048;
  const H = Math.round((W * PITCH_H) / PITCH_W); // ~1328
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const mx = W / PITCH_W; // meters -> px
  const my = H / PITCH_H;

  if (emissiveOnly) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, H);
  } else {
    // mow stripes
    const stripes = 18;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.turfA : PALETTE.turfB;
      ctx.fillRect((i / stripes) * W, 0, W / stripes + 1, H);
    }
  }

  // markings
  ctx.strokeStyle = emissiveOnly ? "#ffffff" : "rgba(238,245,255,0.92)";
  ctx.lineWidth = Math.max(2, 0.12 * mx);
  ctx.lineJoin = "round";

  const inset = 2 * mx;
  // outer boundary
  ctx.strokeRect(inset, 2 * my, W - inset * 2, H - 4 * my);
  // halfway line
  ctx.beginPath();
  ctx.moveTo(W / 2, 2 * my);
  ctx.lineTo(W / 2, H - 2 * my);
  ctx.stroke();
  // center circle + spot
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 9.15 * mx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 0.6 * mx, 0, Math.PI * 2);
  ctx.fillStyle = emissiveOnly ? "#ffffff" : "rgba(238,245,255,0.92)";
  ctx.fill();

  // penalty + goal boxes (both ends)
  const penW = 16.5 * mx;
  const penH = 40.3 * my;
  const goalW = 5.5 * mx;
  const goalH = 18.32 * my;
  for (const side of [0, 1]) {
    const x = side === 0 ? inset : W - inset - penW;
    ctx.strokeRect(x, (H - penH) / 2, penW, penH);
    const gx = side === 0 ? inset : W - inset - goalW;
    ctx.strokeRect(gx, (H - goalH) / 2, goalW, goalH);
    // penalty spot
    const sx = side === 0 ? inset + 11 * mx : W - inset - 11 * mx;
    ctx.beginPath();
    ctx.arc(sx, H / 2, 0.5 * mx, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

export function Pitch() {
  const { colorTex, emissiveTex } = useMemo(() => {
    const colorTex = new THREE.CanvasTexture(drawPitch(false));
    colorTex.colorSpace = THREE.SRGBColorSpace;
    colorTex.anisotropy = 8;
    const emissiveTex = new THREE.CanvasTexture(drawPitch(true));
    emissiveTex.anisotropy = 8;
    return { colorTex, emissiveTex };
  }, []);

  useEffect(() => {
    return () => {
      colorTex.dispose();
      emissiveTex.dispose();
    };
  }, [colorTex, emissiveTex]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
      <planeGeometry args={[PITCH_W, PITCH_H]} />
      <meshStandardMaterial
        map={colorTex}
        emissiveMap={emissiveTex}
        emissive="#bcd4ff"
        emissiveIntensity={0.32}
        roughness={0.85}
        metalness={0}
      />
    </mesh>
  );
}
