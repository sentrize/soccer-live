# THREEJS_STADIUM.md — Cinematic Broadcast Stadium (R3F)

3D lead spec for the "Football World Cup Live" 24/7 stream. All geometry **procedural** (no `.glb` for the stadium). Target **60 FPS @ 1080p**, degrade to 4K. Everything data-driven via **Zustand** so the auto-updater mutates scene state without remounts.

- Stack: `@react-three/fiber@9`, `@react-three/drei@10`, `@react-three/postprocessing@3`, `three@0.17x`, React 19.
- **All R3F is client-only.** `'use client'` + `dynamic(() => import('./StadiumScene'), { ssr: false })`. No WebGL on server.
- Disable React StrictMode in the production build (double-mount doubles resource creation, masks disposal bugs).

---

## 0. Coordinate system / scale (deterministic framing)
- **1 unit = 1 meter.** Pitch = `105 × 68`. Pitch top surface at **`y = 0`**. World origin = pitch center. Cameras orbit on/around +Z sideline.
- Everything derives from `rakeCurve.ts` (see §Linchpin) so bowl vertices, seat instances, and camera rails stay geometrically consistent.

---

## 1. Canvas setup
```tsx
<Canvas
  gl={{
    antialias: false,                 // SMAA in post instead (cheaper/sharper at 4K)
    powerPreference: 'high-performance',
    stencil: false,
    depth: true,
    toneMapping: THREE.ACESFilmicToneMapping,
    toneMappingExposure: 1.15,
  }}
  dpr={[1, 1.5]}                       // HARD cap. 1080p → [1,1.25]; 4K → [1,1]
  shadows="soft"                       // PCFSoft; VSM shimmers on animated crowd
  camera={{ fov: 32, near: 1, far: 800, position: [0, 55, 120] }}
  frameloop="always"                   // 24/7 broadcast is never idle
/>
// once, module scope:
THREE.ColorManagement.enabled = true  // outputColorSpace = SRGB by default in r3f
```
- Do **not** combine `antialias:true` + high DPR at 4K. Use SMAA pass.
- One long-lived Canvas for the stadium region. Do not mount/unmount per scene.

---

## 2. Component tree
```
<StadiumScene>              // <Canvas> + <Suspense> branded loader + composition
 ├─ <Rig/>                  // camera choreography (§9)
 ├─ <EnvironmentDome/>      // night-sky gradient shader + starfield (NO HDRI file)
 ├─ <Pitch/>                // ground, baked stripes/lines, center circle
 ├─ <StadiumBowl/>          // ExtrudeGeometry along rounded-rect (§4)
 ├─ <Stands/>               // InstancedMesh crowd + wave shader (§5)
 ├─ <Roof/>                 // ExtrudeGeometry ring, emissive underside
 ├─ <Floodlights/>          // 4 pylons + glow sprites + real SpotLights
 ├─ <LEDRibbon/>            // CanvasTexture/RT scrolling sponsor+score board
 ├─ <LightRig/>             // ambient/hemi/key/rim (≤6 real lights)
 ├─ <Atmosphere/>           // fog + dust motes + godray hookup
 ├─ <SceneFX/>              // rotating ball, floating icons, fireworks, confetti
 └─ <Post/>                 // single EffectComposer stack (§10)
```

**File layout**
```
components/stadium/
  StadiumScene.tsx  Pitch.tsx  StadiumBowl.tsx  Stands.tsx  Roof.tsx
  Floodlights.tsx   LEDRibbon.tsx  LightRig.tsx  Atmosphere.tsx  Post.tsx  Rig.tsx
  SceneFX/ RotatingBall.tsx FloatingIcons.tsx Fireworks.tsx Confetti.tsx GoalOrchestrator.tsx
  lib/ rakeCurve.ts  roundedRectShape.ts  palettes.ts  disposeObject.ts
hooks/ useShotDirector.ts  useFxStore.ts  useStadiumStore.ts
```

---

## 3. `<Pitch/>`
- **Ground:** single `planeGeometry(105,68)` rotated `-Math.PI/2`, `receiveShadow`.
- **Stripes/lines:** bake into a **`CanvasTexture` (2048×1328) drawn ONCE** — alternating mow stripes `#0d5c2e` / `#0a4a25`, white lines, center circle, penalty boxes, spot. `anisotropy = gl.capabilities.getMaxAnisotropy()`.
- Material: `meshStandardMaterial { roughness:0.85, metalness:0 }`. Add a faint **`emissiveMap` of just the white lines** (low `emissiveIntensity ~0.3`) so lines "pop" under floodlights on camera.
- Turf detail: tiled noise `normalMap` `repeat(20,13)`, `normalScale ~0.15`. Near-free.
- **Dispose** the CanvasTexture on unmount.

---

## 4. `<StadiumBowl/>` — the money component
- **Approach:** `ExtrudeGeometry` where the **2D shape = bowl rake cross-section** and `extrudePath` = a rounded-rectangle `THREE.Shape` loop around the pitch. **One geometry, one draw call** for the whole shell.
- Rounded-rect: end radii ~34m, side ~52m, corner fillet ~24m (`roundedRectShape.ts`).
- **Cross-section profile** (meters, from pitch edge outward/up):
  - Lower tier: `[0,2]→[6,2]→[10,12]→[34,42]→[38,44]`
  - gap, Upper tier: `[40,50]→[58,78]`
- Material: `meshStandardMaterial { color:'#0a0c12', roughness:0.6, metalness:0.3 }` — anodized/concrete-dark. Structure stays in shadow; **crowd + LED do the visual work.**
- Alt (Option B): 4 straight stands + 4 quarter-arc corners as separate pieces **only if** you need per-stand LED control. Costs more draw calls.

---

## 5. `<Stands/>` — crowd without models
- **Crowd = one `InstancedMesh`** of ~20–40k tiny quads/boxes (`0.4×0.6`), positioned on the rake surface via `rakeCurve.ts`, jittered.
- Per-instance color from **team-palette LUT** (`palettes.ts`: home/away blocks + noise) via `setColorAt` / `instanceColor`. Reads as a packed crowd from broadcast distance.
- **Living crowd:** vertex-shader micro-bob `sin(time + instanceOffset)` — no per-frame CPU updates.
- **Mexican wave:** moving phase-band uniform, triggered from store. Throttle the wave update to 30 Hz (accumulator) — save GPU on wide idle shots.
- **LOD:** below a screen-coverage threshold, swap InstancedMesh for a single emissive-noise textured band on the bowl ("far crowd"). Kills the whole instance cost on wide shots.
- **Budget:** 1 draw call. Never render N separate seats.

---

## 6. `<Roof/>`
- `THREE.Shape` ring (outer rounded-rect minus inner opening over pitch) → `ExtrudeGeometry` depth ~3m at `y≈80`.
- Underside **emissive dark-teal** tint → bloom catches the leading edge = signature "floating halo."
- Optional tension cables: `InstancedMesh` of thin cylinders, **≤200 instances**.

---

## 7. `<Floodlights/>`
- 4 corner **pylons:** tapered `boxGeometry` masts + `boxGeometry` lamp-array head.
- **Visible lamps:** `InstancedMesh` ~24 small emissive quads per pylon (`emissiveIntensity 4–8`, `#eaf2ff`, `toneMapped={false}`). These *look* like lamps; they don't illuminate.
- **Billboard glow sprite** (radial-gradient additive texture) at each head → bloom produces the flare halo for free. Doubles as the GodRays `sun` source.
- Actual illumination = a few real SpotLights (§8), **NOT 96 lights**.

---

## 8. `<LightRig/>` — dark broadcast look
Keep **real lights ≤ 6**. Everything else is emissive + bloom fakery. Pick ONE convention (physically-correct `decay=2` + high candela, OR legacy intensities ~1–3) and stick to it.

| Light | Type | Params | Role |
|---|---|---|---|
| Ambient | `ambientLight` | `intensity 0.12`, `#1a2138` | lift blacks, cold night base |
| Sky/ground | `hemisphereLight` | sky `#2a3a6e`, ground `#0a0a0f`, `0.3` | blue-from-above fill |
| **Key** | `spotLight` | `pos [0,120,0]`, `angle 0.5`, `penumbra 0.6`, `intensity 900` (decay 2), `#dfeaff`, `castShadow` | main pitch light pool |
| Corner fill ×2 | `spotLight` | from pylon heads, `intensity 400`, `penumbra 0.8`, cool white | multi-source shadows = realism |
| **Rim/hero** | `spotLight`/`directionalLight` | low grazing from sideline, `#ffd27a`, `intensity 250` | edge separation, gold accent |

- **Shadows:** ONLY Key casts hi-res (`mapSize 2048`, `bias -0.0004`, `normalBias 0.02`, tight `shadow.camera` frustum around pitch). Corner fills `mapSize 1024` or shadowless.
- **Recompute shadow only on camera cut / key move:** `key.shadow.autoUpdate = false`, set `key.shadow.needsUpdate = true` on shot change. Saves per-frame shadow cost.
- **Env map:** `<EnvironmentDome/>` = big inverted `sphereGeometry` + `ShaderMaterial` vertical gradient `#05070f → #0b1a3a` + faint procedural starfield `Points`. Feed a **small generated gradient cubemap** to `<Environment>` for metal reflections on LED/roof — **do NOT load a 4K HDRI.**

---

## 9. `<LEDRibbon/>` — signature broadcast element
- Thin extruded ring at pitch edge, `y≈2.5`.
- Material `meshBasicMaterial` (unlit) with a **single reusable `CanvasTexture` or `WebGLRenderTarget`** you repaint each frame (scrolling sponsors + live score). High brightness / `toneMapped={false}` so bloom blooms it.
- **Reuse ONE texture/target** — repaint the 2D canvas + `texture.needsUpdate = true`. NEVER allocate a new texture per frame or per score change (this is the #1 24/7 GPU-memory leak).
- **Goal moment:** flash ribbon white→gold, pulse bloom — cheap, high-impact.

---

## 10. FX list — implementation note + perf budget (1080p, 16.6ms frame)

FX event bus = **`useFxStore` (Zustand)**. React Query score poller detects a score delta → `useFxStore.getState().triggerGoal()` which increments a monotonic `goalNonce`. Effects `subscribe` transiently (no React re-render) and mutate Three objects in `useFrame`. **Never** allocate per frame; **never** drive per-frame animation via React state.

| FX | Implementation note | Idle | Active |
|---|---|---|---|
| **Rotating football** | Hero: Draco glTF ball or `<Sphere>` + PBR pentagon texture. `useFrame: rot.y += dt*0.3`. `metalness 0.1 roughness 0.35 envMapIntensity 1.2` + gold `emissive #FFB800 @0.4`. Wrap in drei `<Float speed={1.5} rotationIntensity={0.4} floatIntensity={0.6}>`. Bake AO, no real shadow. | 0.1ms | 0.1ms |
| **Floating icons** | drei `<Instances limit={200}>` of billboarded alpha-mapped plane; `meshBasicMaterial` additive `toneMapped={false}` color `#FFD24A`>1 → bloom. Billboard via `camera.quaternion` each frame. Animate matrix in `useFrame`. | 0.5ms | 0.5ms |
| **Fog** | `<fog attach="fog" args={['#05070f', 90, 400]}>`. Animate `fog.density` from store for goal buildup. Free. Hides bowl far edge, adds depth. | 0ms | 0ms |
| **Flying particles** | drei `<Sparkles count={300} scale={[20,10,20]} size={4} speed={0.4} noise={1.5} color="#5AA9FF">`. One draw call. Ambient, always on. Second gold `<Sparkles>` near ball. Do NOT use for bursts. | 0.3ms | 0.3ms |
| **Fireworks (goal)** | **Custom pooled `THREE.Points`**, preallocated (e.g. 8×400=3200 verts). Subscribe to `goalNonce` → reset a slice's pos/vel/life. `pos+=vel*dt; vel.y-=g*dt; alpha=life/max`. `pointsMaterial vertexColors additive depthWrite={false} toneMapped={false} map={sparkTex}`. HDR colors → bloom glow. Auto-stops at life expiry. | 0ms | 1–2ms |
| **Confetti** | Pooled **instanced quads** (points can't rotate). `<Instances limit={600}>` tiny plane, `DoubleSide` vertexColors, gold/red/blue/green. Per-instance gravity + 2-axis tumble + drift + sin flutter, fade near end. Spawn top edge on `goalNonce`. | 0ms | ~1ms |
| **God rays** | Prefer **fake additive cone meshes** behind ball/floodlights (reliable, cheap at 4K, no React-19 quirk). Post `<GodRays sun={sunRef} samples={30} density={0.9} decay={0.94} weight={0.4}>` **only at 1080p** (fill-rate bound at 4K). Pass ref object not `.current` (React-19 mount-order guard). | 0.5ms (cone) / 2–3ms (post) | same |
| **Lens flare** | Do NOT use three's example `Lensflare` (React-19 flaky). Use a **post-processing lens-flare effect** (Ultimate Lens Flare for R3F) anchored to `sun` screen pos. Toggle OFF when sun off-screen. Pulse on goal. | ~1ms | ~1ms |
| **DOF** | `<DepthOfField focusDistance={0.02} focalLength={0.05} bokehScale={4} height={720}/>`. **PIN `height=720`** so DoF never renders at 4K (single most important 4K optimization). Gentle; hero/replay shots only — blurred HUD text is unreadable on stream. | 2–4ms | 2–4ms |
| **Bloom** | `<Bloom mipmapBlur intensity={1.1} luminanceThreshold={0.9} luminanceSmoothing={0.3} levels={6} radius={0.7}/>`. `mipmapBlur` mandatory. Anything with color/emissive >1 + `toneMapped={false}` opts in (floodlights, LED, lines, fireworks, sparkles, gold). GSAP-pulse `intensity 1.1→2.2→1.1` over 1.5s on goal. | 1.5–2.5ms | 2.5ms |

**Goal orchestration:** one `triggerGoal` fans out via a single GSAP timeline keyed off `goalNonce` → fireworks spawn + confetti spawn + bloom pulse + fog spike + LED white→gold + optional camera shake. Decoupled from the data layer entirely.

**Total:** ~11–14ms idle, ~14–16ms during goal. Headroom is tight — apply 4K cuts.

---

## 11. `<Post/>` — single EffectComposer (order matters)
Bloom is triggered by HDR (color/emissive >1). You do **not** need SelectiveBloom — `Bloom` + `luminanceThreshold` + letting neon/gold exceed 1.0 is faster and cleaner for OBS. (SelectiveBloom is a fallback if the dark bowl blooms unexpectedly.)
```tsx
<EffectComposer disableNormalPass multisampling={0}>
  <SMAA/>                                                   {/* AA (MSAA+composer = wasted bandwidth) */}
  <N8AO aoRadius={2} intensity={2} quality="performance"/>
  <DepthOfField height={720} bokehScale={4} focusDistance={0.02} focalLength={0.05}/>
  <Bloom mipmapBlur intensity={1.1} luminanceThreshold={0.9} luminanceSmoothing={0.3} levels={6} radius={0.7}/>
  {is1080p && <GodRays sun={sunRef} samples={30} density={0.9} decay={0.94} weight={0.4} blur/>}
  {sunOnScreen && <UltimateLensFlare position={sunPos}/>}
  <ChromaticAberration offset={[0.0006, 0.0006]}/>          {/* subtle; drop at 4K */}
  <Vignette offset={0.3} darkness={0.55}/>
  <ToneMapping mode={ToneMappingMode.ACES_FILMIC}/>          {/* if not set on gl */}
</EffectComposer>
```
- **Single composer at scene root. Never stack composers.**

---

## 12. `<Rig/>` — camera slow-orbit spec
Do **not** use OrbitControls/CameraControls for autonomous motion (those are for user input, and `demand`+CameraControls causes skipped-frame jank, drei #2005). **Drive the camera imperatively in ONE `useFrame`** with frame-rate-independent damping.

```tsx
// module scope — NEVER allocate inside useFrame (GC pause = dropped stream frame)
const _target = new THREE.Vector3(0, 8, 0)
const _desired = new THREE.Vector3()

function BroadcastCamera() {
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime
    const period = 60                             // 45–90s/rev; 60s = broadcast sweet spot
    const angle  = (t / period) * Math.PI * 2
    const radius = 70
    const height = 22 + Math.sin(t * 0.12) * 8    // vertical breathing (amp 6–10, 0.1–0.15Hz)
    _desired.set(Math.cos(angle)*radius, height, Math.sin(angle)*radius)
    const lambda = 2.2                            // 1–2 cinematic, 3–5 responsive
    s.camera.position.x = THREE.MathUtils.damp(s.camera.position.x, _desired.x, lambda, dt)
    s.camera.position.y = THREE.MathUtils.damp(s.camera.position.y, _desired.y, lambda, dt)
    s.camera.position.z = THREE.MathUtils.damp(s.camera.position.z, _desired.z, lambda, dt)
    s.camera.lookAt(_target)                      // damp target too, lambda 3.0 (leads position)
  })
  return null
}
```
- **`MathUtils.damp` not `lerp`** — exponential smoothing is frame-rate independent (`1-exp(-lambda*dt)`). Raw `lerp` stutters when OBS drops frames.
- **FOV 30–40°** (telephoto = cinematic; 60°+ = video-game).
- **Curved flythrough:** `CatmullRomCurve3(..., closed=true, 'catmullrom', 0.5)` + **`getPointAt(u)`** (arc-length, constant speed — NOT `getPoint`). Damp the sampled point → position.
- **Multi-shot switcher** (broadcast cut feel): Zustand `shotIndex` → damp between shot presets. Advance every 6–20s or on match events. Damping makes every cut a smooth glide.
  - Presets: Wide sideline `[0,45,115]`; High corner `[70,60,90]`; Low tunnel/hero `[0,4,60]` (look up at floodlights); Roof orbit (slow spin).
- **`camera.updateProjectionMatrix()` only when FOV/near/far actually changes** (guard it), never every frame.
- Subtle life: drei `<CameraShake maxYaw={0.01} maxPitch={0.01} maxRoll={0.005} yawFrequency={0.15} pitchFrequency={0.15} intensity={0.5}/>`. Keep tiny or it's nauseating. Do NOT use `<Float>` on the camera.
- **GSAP** for authored one-shots (intro/outro stingers): tween a plain object, read it in `useFrame` — never have GSAP and `useFrame` both write the camera transform.
- **One `useFrame` owns the camera.** Multiple writers jitter.
- `logarithmicDepthBuffer` OFF unless pitch lines z-fight.

---

## 13. The linchpin: `rakeCurve.ts`
One function maps normalized `(u = around perimeter, v = up the rake)` → world **position + normal**. Reuse it for: bowl extrude vertices, seat instance positions, and camera dolly rails. Keeps the entire stadium geometrically consistent and framing deterministic.

---

## 14. 24/7 stability + disposal checklist

**Frameloop**
- `frameloop="always"` for this animated broadcast Canvas. (Idle-only ambient regions elsewhere → `demand` + `invalidate()`.)
- One Canvas per independently-animating region; separate Canvases = independent loops.
- Throttle non-camera anim (crowd wave, slow motes) to 30 Hz via a delta accumulator.
- On `document.visibilityState === 'hidden'` (OBS scene switch) → `gl.setAnimationLoop(null)` / `frameloop="never"`; restore on `visible`.

**DPR**
- **Hard cap** `dpr={[1,1.5]}`. 1080p → `[1,1.25]`; 4K → `[1,1]` (4K framebuffer is already huge).
- Prefer a **static measured DPR** for the fixed OBS box over adaptive (`<PerformanceMonitor>` pops resolution visibly on stream). If used: `onDecline→1, onIncline→1.5`.
- Match Canvas size to OBS canvas resolution; no CSS scaling of the canvas element.

**Disposal (GPU memory is NOT garbage-collected)**
- Let R3F auto-dispose **declarative** JSX objects on unmount. Leaks come from **imperative** creation.
- **Textures are the #1 24/7 leak.** Reuse ONE CanvasTexture/RenderTarget for the LED ribbon and any live score/crest graphic — repaint + `needsUpdate=true`, never re-create. Cache crest/flag textures in a `Map` keyed by URL; dispose only on eviction.
- Render targets & composer passes: **resize, don't recreate**, on resolution change; `.dispose()` on teardown.
- Imperative helper on any manually-built subtree:
```ts
export function disposeObject(obj: THREE.Object3D) {
  obj.traverse((c) => {
    const m = c as THREE.Mesh
    m.geometry?.dispose()
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
    mats.forEach((mat) => {
      Object.values(mat).forEach((v: any) => v?.isTexture && v.dispose())
      mat.dispose()
    })
  })
}
```
- Do NOT store Three objects (meshes/materials/textures) in Zustand — keeps refs alive, breaks structural sharing.
- Clean up every listener / RAF / interval in `useEffect` return. Let React Query own refetch; no hand-rolled `setInterval` inside `useFrame`.

**Instancing / draw calls**
- Draw-call budget: bowl(1) roof(1) pitch(1) crowd(1) lamps(1/pylon batched) ribbon(1) → **target < 20** for the stadium; whole scene **< 100–150**. Watch `gl.info.render.calls`.
- Merge static decor with `BufferGeometryUtils.mergeGeometries`. Share one material/geometry instance across many meshes.
- Instance ALL repetition (crowd, lamps, icons, confetti, cables). Particles → `Points`/instanced, animated in vertex shader, not CPU attribute updates.
- Avoid transparent overdraw stacks — prefer baked glow textures over many additive layers.

**Context loss (WILL happen over hours — TDR on Windows)**
```tsx
useEffect(() => {
  const canvas = gl.domElement
  const onLost = (e: Event) => { e.preventDefault(); /* preventDefault is MANDATORY for restore */ }
  const onRestored = () => invalidate()
  canvas.addEventListener('webglcontextlost', onLost, false)
  canvas.addEventListener('webglcontextrestored', onRestored, false)
  return () => {
    canvas.removeEventListener('webglcontextlost', onLost)
    canvas.removeEventListener('webglcontextrestored', onRestored)
  }
}, [gl, invalidate])
```
- **Watchdog:** if `restored` doesn't fire in ~3–5s or `gl.getContext().isContextLost()` stays true → remount Canvas via React `key` bump (`setCanvasKey(k=>k+1)`). Stream self-heals with no human.
- Log context-loss to a health endpoint (OBS can't see console).
- Reduce frequency: clamp DPR, cap memory (leaks → GPU OOM → context loss).

**Clean unmount**
```tsx
useEffect(() => () => { gl.dispose(); gl.forceContextLoss() }, [gl])
```
- Browsers hard-limit ~16 live contexts then silently drop the oldest — one long-lived Canvas + `forceContextLoss` on teardown avoids it.

**Pre-flight monitoring (before going live)**
- [ ] 8h+ overnight run: log `gl.info.memory` every 60s → geometries & textures must **plateau**, not climb.
- [ ] JS heap (`performance.memory`) stable over hours.
- [ ] `gl.info.render.calls` stable as data cycles.
- [ ] Simulate loss: `gl.getContext().getExtension('WEBGL_lose_context').loseContext()` → confirm auto-restore + watchdog remount.
- [ ] DevTools Performance Monitor: listener count flat (no accumulating listeners/timers).
- [ ] Frameloop audit; DPR locked to single measured value; StrictMode OFF in prod.

**4K profile cuts (apply all):** `dpr` cap 1.5→1; pin DoF `height=720`; swap post-GodRays → fake cones; drop cloud/segment counts ~40%; N8AO `quality="performance"`; drop ChromaticAberration; if still over budget, drop DoF entirely (least-noticeable loss on stream).

---

## 15. Data-driven state (Zustand → no remounts)
- `useStadiumStore`: `mode` (`day`/`night`/`goal-celebration`) → light color/intensity; crowd palette by playing teams; LED content; `shotIndex`.
- `useFxStore`: `goalNonce` (monotonic), `goalAt`, `fogDensity`, `bloomIntensity`.
- React Query score poller → `triggerGoal()`. All scene mutation is transient subscription in `useFrame`; no React re-render, no remount.
