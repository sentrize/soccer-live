import * as THREE from "three";

/**
 * Module-scope pool of shared GPU objects (geometries / materials / textures).
 *
 * WHY: In a 24/7 broadcast the Canvas is never remounted, but React can still
 * mount/unmount subtrees (e.g. HMR in dev). Recreating GPU resources is the #1
 * source of memory growth. Everything here is created ONCE, lazily, and shared
 * across every consumer. `disposeAll()` frees the whole pool on final teardown.
 *
 * All allocation happens on first access from a client component (never during
 * SSR — this module is only imported by "use client" trees behind ssr:false).
 */

const registry = new Set<{ dispose: () => void }>();

/** Track any disposable so it is freed on final teardown. */
export function track<T extends { dispose: () => void }>(obj: T): T {
  registry.add(obj);
  return obj;
}

/** Generic recursive disposer for an imperatively-built subtree. */
export function disposeObject(obj: THREE.Object3D) {
  obj.traverse((c) => {
    const m = c as THREE.Mesh;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    mats.forEach((mat) => {
      for (const v of Object.values(mat)) {
        if ((v as THREE.Texture | null)?.isTexture) (v as THREE.Texture).dispose();
      }
      mat.dispose();
    });
  });
}

// ---------------------------------------------------------------------------
// Palette — dark-futuristic broadcast look. Neon rim runs blue -> purple -> gold.
// ---------------------------------------------------------------------------
export const PALETTE = {
  bg: "#05070f",
  fog: "#05070f",
  structure: "#0a0c12",
  structureLit: "#121826",
  neonBlue: "#3aa0ff",
  neonPurple: "#8a5cff",
  gold: "#ffb800",
  green: "#26c281",
  turfA: "#0d5c2e",
  turfB: "#0a4a25",
  line: "#eef5ff",
  crowdCool: "#2a3a6e",
  lamp: "#eaf2ff",
} as const;

// ---------------------------------------------------------------------------
// Lazy singleton helper.
// ---------------------------------------------------------------------------
function lazy<T extends { dispose: () => void }>(make: () => T): () => T {
  let cached: T | null = null;
  return () => {
    if (!cached) cached = track(make());
    return cached;
  };
}

// --- Shared geometries -----------------------------------------------------

/** Unit box reused for crowd instances (scaled per-instance via matrix). */
export const getSeatGeometry = lazy(() => new THREE.BoxGeometry(0.42, 0.62, 0.42));

/** Small quad for the floodlight lamp instances. */
export const getLampGeometry = lazy(() => new THREE.PlaneGeometry(0.55, 0.55));

/** Confetti quad (double-sided, tumbling). */
export const getConfettiGeometry = lazy(() => new THREE.PlaneGeometry(0.5, 0.7));

/** Football base sphere. */
export const getBallGeometry = lazy(() => new THREE.IcosahedronGeometry(3.2, 4));

// --- Shared materials ------------------------------------------------------

export const getStructureMaterial = lazy(
  () =>
    new THREE.MeshStandardMaterial({
      color: PALETTE.structure,
      roughness: 0.6,
      metalness: 0.35,
    }),
);

// --- Shared radial-gradient sprite texture (glow / spark) ------------------

/** Soft radial gradient used for floodlight glow sprites and particle sparks. */
export const getGlowTexture = lazy(() => {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.85)");
  grad.addColorStop(0.55, "rgba(255,255,255,0.25)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
});

/** Dispose the entire shared pool. Call once on final scene teardown. */
export function disposeAll() {
  for (const obj of registry) {
    try {
      obj.dispose();
    } catch {
      /* ignore double-dispose */
    }
  }
  registry.clear();
}
