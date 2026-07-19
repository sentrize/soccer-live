"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { PALETTE } from "./assets";

/**
 * Procedural stadium shell. The bowl is a single ExtrudeGeometry: a 2D rake
 * cross-section swept along a rounded-rectangle path around the pitch — one
 * geometry, one draw call for the whole tiered bowl. On top sit a floating roof
 * ring, an emissive neon rim that animates blue -> purple -> gold, and an LED
 * ribbon band at pitch edge. Dark metallic materials keep the structure in
 * shadow so crowd + neon do the visual work.
 *
 * All geometries are built once in useMemo and disposed on unmount.
 */

// --- rounded-rect path helper (XZ plane) -----------------------------------
function roundedRectPoints(
  halfX: number,
  halfZ: number,
  radius: number,
  segments: number,
): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const r = Math.min(radius, halfX, halfZ);
  // 4 corners, each an arc; walk clockwise
  const corners = [
    { cx: halfX - r, cz: halfZ - r, a0: 0 },
    { cx: -halfX + r, cz: halfZ - r, a0: Math.PI / 2 },
    { cx: -halfX + r, cz: -halfZ + r, a0: Math.PI },
    { cx: halfX - r, cz: -halfZ + r, a0: (3 * Math.PI) / 2 },
  ];
  for (const c of corners) {
    for (let i = 0; i <= segments; i++) {
      const a = c.a0 + (i / segments) * (Math.PI / 2);
      pts.push(new THREE.Vector2(c.cx + Math.cos(a) * r, c.cz + Math.sin(a) * r));
    }
  }
  return pts;
}

export function Stadium() {
  const rimRef = useRef<THREE.MeshStandardMaterial>(null);
  const rimColor = useMemo(() => new THREE.Color(), []);

  const { bowlGeo, roofGeo, rimGeo, ledGeo } = useMemo(() => {
    // Pitch is 105 x 68; bowl wraps outside it.
    const halfX = 105 / 2 + 8; // ~60.5
    const halfZ = 68 / 2 + 8; // ~42
    const cornerR = 26;
    const seg = 10;
    const path = roundedRectPoints(halfX, halfZ, cornerR, seg);

    // --- bowl: sweep a rake cross-section along the rounded-rect ---
    // cross-section in local (outward = +x2d, up = +y2d), meters from pitch edge
    const shape = new THREE.Shape();
    shape.moveTo(0, 1.5);
    shape.lineTo(5, 1.5);
    shape.lineTo(9, 11);
    shape.lineTo(32, 40);
    shape.lineTo(36, 42);
    shape.lineTo(50, 44); // top lip outward
    shape.lineTo(50, 0);
    shape.lineTo(0, 0);
    shape.closePath();

    // Build a closed extrude path from the rounded-rect points.
    const path3 = new THREE.CatmullRomCurve3(
      path.map((p) => new THREE.Vector3(p.x, 0, p.y)),
      true,
      "catmullrom",
      0.0,
    );
    const bowlGeo = new THREE.ExtrudeGeometry(shape, {
      steps: path.length + 20,
      extrudePath: path3,
      bevelEnabled: false,
    });
    bowlGeo.computeVertexNormals();

    // --- roof ring: outer rounded-rect minus inner opening over pitch ---
    const roofOuter = new THREE.Shape(roundedRectPoints(halfX + 6, halfZ + 6, cornerR + 4, seg));
    const roofInner = new THREE.Path(roundedRectPoints(halfX - 18, halfZ - 18, cornerR, seg));
    roofOuter.holes.push(roofInner);
    const roofGeo = new THREE.ExtrudeGeometry(roofOuter, {
      depth: 3,
      bevelEnabled: false,
    });
    // ExtrudeGeometry extrudes along +Z; lay it flat and lift to roof height.
    roofGeo.rotateX(-Math.PI / 2);
    roofGeo.translate(0, 62, 0);
    roofGeo.computeVertexNormals();

    // --- neon rim: a thin torus-like band traced on the top lip ---
    const rimGeo = new THREE.TubeGeometry(path3, 220, 0.9, 8, true);
    rimGeo.scale((halfX + 4) / halfX, 1, (halfZ + 4) / halfZ);
    rimGeo.translate(0, 45, 0);

    // --- LED ribbon: unlit bright band at pitch edge ---
    const ledPath = new THREE.CatmullRomCurve3(
      roundedRectPoints(halfX - 6, halfZ - 6, cornerR - 6, seg).map(
        (p) => new THREE.Vector3(p.x, 0, p.y),
      ),
      true,
      "catmullrom",
      0.0,
    );
    const ledGeo = new THREE.TubeGeometry(ledPath, 200, 0.7, 6, true);
    ledGeo.translate(0, 2.6, 0);

    return { bowlGeo, roofGeo, rimGeo, ledGeo };
  }, []);

  // dispose the manually-built geometries on unmount
  useEffect(() => {
    return () => {
      [bowlGeo, roofGeo, rimGeo, ledGeo].forEach((g) => g.dispose());
    };
  }, [bowlGeo, roofGeo, rimGeo, ledGeo]);

  // animate the neon rim hue blue -> purple -> gold
  useFrame((state) => {
    const mat = rimRef.current;
    if (!mat) return;
    const t = (Math.sin(state.clock.elapsedTime * 0.18) + 1) / 2; // 0..1
    // hue: blue(0.6) -> purple(0.78) -> gold(0.13) via a folded ramp
    const hue = t < 0.5 ? 0.6 + t * 0.36 : 0.78 - (t - 0.5) * 1.3;
    rimColor.setHSL((hue + 1) % 1, 0.85, 0.6);
    mat.emissive.copy(rimColor);
    mat.color.copy(rimColor);
  });

  return (
    <group>
      {/* bowl shell */}
      <mesh geometry={bowlGeo} castShadow receiveShadow>
        <meshStandardMaterial color={PALETTE.structure} roughness={0.62} metalness={0.35} />
      </mesh>

      {/* subtle lit inner band so the tiers read against the dark */}
      <mesh geometry={bowlGeo} scale={[0.999, 1, 0.999]}>
        <meshStandardMaterial
          color={PALETTE.structureLit}
          roughness={0.9}
          metalness={0.1}
          emissive={PALETTE.crowdCool}
          emissiveIntensity={0.12}
          transparent
          opacity={0.35}
          depthWrite={false}
        />
      </mesh>

      {/* floating roof halo */}
      <mesh geometry={roofGeo} castShadow>
        <meshStandardMaterial
          color="#070910"
          roughness={0.5}
          metalness={0.55}
          emissive="#0a2b33"
          emissiveIntensity={0.6}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* animated neon rim (bloom catches this) */}
      <mesh geometry={rimGeo}>
        <meshStandardMaterial
          ref={rimRef}
          color={PALETTE.neonBlue}
          emissive={PALETTE.neonBlue}
          emissiveIntensity={2.4}
          roughness={0.4}
          metalness={0.2}
          toneMapped={false}
        />
      </mesh>

      {/* LED ribbon at pitch edge (unlit, blooms) */}
      <mesh geometry={ledGeo}>
        <meshBasicMaterial color={PALETTE.neonBlue} toneMapped={false} />
      </mesh>
    </group>
  );
}
