"use client";

import dynamic from "next/dynamic";

/**
 * Public entry point for the 3D stadium. Pages render <SceneLoader/> and get a
 * persistent, cinematic WebGL background that fills its container (absolute
 * inset-0) and sits behind the 2D HUD.
 *
 * The heavy WebGL bundle is code-split and loaded client-only (ssr:false — no
 * WebGL on the server). Until it hydrates we show a broadcast-safe dark frame
 * so the stream never flashes white. This module must be a client module
 * because ssr:false is only valid inside client components.
 */

const BroadcastScene = dynamic(() => import("./BroadcastScene"), {
  ssr: false,
  loading: () => (
    <div
      className="absolute inset-0"
      style={{
        background:
          "radial-gradient(120% 90% at 50% 30%, #0b1a3a 0%, #070b16 55%, #05070f 100%)",
      }}
    />
  ),
});

export default function SceneLoader() {
  return <BroadcastScene />;
}
