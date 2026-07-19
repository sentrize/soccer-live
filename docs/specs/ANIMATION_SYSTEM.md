# ANIMATION_SYSTEM.md — Broadcast Motion System

Motion catalog for the 24/7 Football World Cup Live platform. Everything targets **60fps at 1080p/4K under OBS capture**. Golden rule: **animate `transform`/`opacity`/`filter` only**, drive per-frame values through `MotionValue`/refs (never React state), one shared RAF clock.

---

## 0. System ownership — who animates what

| System | Owns | Never touches |
|---|---|---|
| **GSAP** | Master scene timeline, scene sequencing, DOM wipes/reveals, camera proxy, multi-element choreography, `timeScale` interrupts, staggered reveals inside a scene | A property Framer Motion or `useFrame` also drives |
| **Framer Motion** (`motion/react`) | Self-contained component micro-interactions: count-up, RankFlip/standings layout, TiltCard, PossessionBar, StaggerReveal, GoalCelebration, AnimatePresence mount/unmount | Cross-component sequencing, camera |
| **R3F `useFrame`** | Continuous 3D: stadium ambient, particles, lights, shader uniforms, applying GSAP camera proxy | DOM layout |
| **Raw Canvas 2D + shared RAF** | Dense/streaming viz: MomentumGraph, >30-node charts | — |

**Handoff rules (one property, one owner):**
- GSAP → Framer Motion: GSAP `.call()` flips a Zustand flag → `AnimatePresence` reacts.
- GSAP → R3F: only via a module-scope proxy object; GSAP writes it, `useFrame` reads it.
- If GSAP animates a card's `x`, Framer Motion must not have a `transition` on that card's `x`.

**Package note (2026):** Framer Motion is now `motion`; import from `motion/react`. All animation components are `"use client"`.

---

## 1. Shared timing / easing tokens (single source of truth)

`lib/motion/tokens.ts` — imported by every Framer component.

```typescript
import type { Transition, Variants } from "motion/react";

export const EASE = {
  broadcast:  [0.16, 1, 0.3, 1] as const,     // expo-out; primary reveal
  swoop:      [0.65, 0, 0.35, 1] as const,     // in-out for scene wipes
  snap:       [0.5, 0, 0, 1] as const,         // ticker / number lock-in
  overshoot:  [0.34, 1.56, 0.64, 1] as const,  // back-out pop-in badges
} as const;

export const SPRING = {
  score:  { type: "spring", mass: 0.8, stiffness: 75,  damping: 15 } as Transition,
  card:   { type: "spring", stiffness: 300, damping: 30 } as Transition,
  layout: { type: "spring", stiffness: 500, damping: 45, mass: 1 } as Transition,
  gauge:  { type: "spring", stiffness: 90,  damping: 15 } as Transition,
  gentle: { type: "spring", stiffness: 120, damping: 20 } as Transition,
} as const;

export const DUR = { fast: 0.25, base: 0.5, slow: 0.9, scene: 1.1 } as const;
export const STAGGER = { tight: 0.05, base: 0.06, loose: 0.08 } as const;
```

`lib/motion/gsapEase.ts` — mirror the same bezier values in GSAP CustomEase (define once at boot):

```typescript
CustomEase.create("broadcastIn",  "0.16, 1, 0.3, 1");   // == EASE.broadcast
CustomEase.create("broadcastOut", "0.7, 0, 0.84, 0");
CustomEase.create("wipe",         "0.83, 0, 0.17, 1");
CustomEase.create("overshoot",    "0.34, 1.56, 0.64, 1");
```

**Duration bands (broadcast, not web):** reveals `0.6–0.9s`, wipes `0.45–0.7s`, camera `1.2–2.0s`, lower-thirds `0.5s in / 0.4s out`, stat pop `0.6–0.8s`, stagger step `50–80ms`.

**Color tokens:** gold `#FFD24A`, cyan `#00E5FF`, deep bg `#070A14`, glass panel `rgba(20,28,48,.55)` + `backdrop-blur(20px)` + `1px rgba(255,255,255,.12)` border.

---

## 2. Shared primitives / hooks

### `useRafClock` — one loop for the whole app
Single RAF loop in a Zustand store; every imperative viz subscribes and reads targets via ref. Multiple RAF loops = jank. `gsap.ticker` is a separate loop (GSAP owns it) — do not add a second RAF for GSAP.

```typescript
// gsap boot (once, client): pin broadcast fps, kill catch-up stutter on OBS
gsap.ticker.fps(60);
gsap.ticker.lagSmoothing(0);
```

### `usePrevious<T>` — rank-delta arrows
```typescript
export function usePrevious<T>(v: T): T | undefined {
  const ref = useRef<T>(); useEffect(() => { ref.current = v; }); return ref.current;
}
```

### `useAnimatedNumber` (imperative, non-Framer) — for canvas/DOM readouts outside Framer trees
Writes `textContent` via ref, zero re-renders. Use `easeOutExpo` for stat pops, `easeInOutCubic` for bar fills. (Inside a Framer tree, prefer `AnimatedNumber` below.)

---

## 3. Component catalog

### 3.1 `AnimatedNumber` — count-up (scores, stats, viewer count)
`useSpring` + `useTransform` drive `textContent`, no re-renders.

- **Props:** `value: number`, `format?: "int" | "decimal1" | "pct"`, `className?`.
- **Behavior:** spring toward `value` on change; `SPRING.score`. Flash gold glow on change: key `animate={{ color: ["#fff","#FFD24A","#fff"] }}` `duration 0.6` on `value`.
- **Odometer variant:** each digit column is a `0–9` vertical strip in `overflow-hidden h-[1em]`; animate `y = -digit*1em` with `SPRING.score`. Use for jersey numbers / clean 2-digit scores.
- **Always `tabular-nums`** so width never jitters.
- **Match clock exception:** NOT a spring — drive from the RAF/Zustand clock, render plain text. Spring on a monotonic clock looks wrong.

```typescript
const spring = useSpring(value, SPRING.score);
const display = useTransform(spring, (c) =>
  format === "decimal1" ? c.toFixed(1) :
  format === "pct"      ? `${Math.round(c)}%` :
  Math.round(c).toLocaleString("en-US"));
useEffect(() => { spring.set(value); }, [spring, value]);
```

### 3.2 `RankFlip` / `StandingsTable` — FLIP reorder for standings
Motion FLIPs via transform (GPU, no reflow).

- **Props:** `teams: Team[]` (pre-sorted; **stable `key={t.id}`**).
- **Behavior / rules:**
  - Wrap in `<LayoutGroup>`; each row `layout` + `layoutId={team-${id}}`.
  - `AnimatePresence mode="popLayout"` → exiting rows leave flow instantly, others slide up.
  - `initial={false}` on AnimatePresence → no flash on OBS scene start / hydration.
  - `layout="position"` on children that only move (rank #, name) → no text squish.
  - `tabular-nums`, `will-change-transform` on rows; add `layoutScroll` on any scroll ancestor.
  - Cap simultaneous `layout` rows to **~40**; virtualize longer, animate only the visible window.
- **Timing:** `SPRING.layout`. Enter `{opacity:0,x:-24}→0`, exit `{opacity:0,scale:0.9}`.
- **Rank-delta indicator:** `usePrevious` index → render ▲/▼ (gold/red) through `AnimatePresence`, fades after ~1.5s.

### 3.3 `SceneTransition` / `SceneHost` — full-screen segment change (Framer path)
For lightweight scene swaps not needing GSAP choreography. Scenes are `position:absolute inset-0` so enter/exit overlap in space (no layout jump).

- **Props:** `scene: string` (key), `children`.
- **Behavior:** single `AnimatePresence mode="wait"` at scene root — old scene fully exits before new enters (broadcast segments never muddle).
- **Variants / timing:**
  - initial `{opacity:0, scale:1.04, blur:12px}`
  - animate → `{opacity:1, scale:1, blur:0}` `DUR.scene` `EASE.broadcast`
  - exit → `{opacity:0, scale:0.98, blur:8px}` `DUR.base` `EASE.swoop`
- **4K guard:** gate `filter: blur` behind an `is4K` flag; fall back to opacity+scale if FPS drops. Blur is the #1 FPS killer.

### 3.4 GSAP scene wipe — the FIFA/Sky hard-cut (heavy transitions)
Use GSAP when the transition choreographs camera + DOM + score bug together. Transitions are **functions returning paused timelines** so the scheduler can chain/reverse/`timeScale`.

```typescript
function sceneWipe(oldScene, newScene, wipePanel) {
  const tl = gsap.timeline({ defaults: { ease: "wipe" } });
  tl.fromTo(wipePanel, { xPercent:-110, skewX:-14 }, { xPercent:0, skewX:-14, duration:0.45 })
    .set(oldScene, { autoAlpha:0 }).set(newScene, { autoAlpha:1 })   // swap under cover
    .to(wipePanel, { xPercent:130, skewX:-14, duration:0.5 }, ">-0.05")
    .from(newScene.querySelectorAll("[data-reveal]"),
          { yPercent:40, autoAlpha:0, duration:0.7, stagger:0.06, ease:"expo.out" }, "<0.15");
  return tl;
}
```
- Neon leading edge: 4px gold/cyan gradient border on `wipePanel` sells the sweep.
- Use `autoAlpha` (opacity+visibility) not `opacity` — hidden layers stop compositing.
- `will-change: transform, opacity` on wiped layers; set `willChange:"auto"` in `onComplete`.

### 3.5 `PossessionBar` — dual 100% stacked
- **Props:** `home: number`, `away: number` (percent), `homeColor`, `awayColor`.
- **Behavior:** two children driven by `transform: scaleX()` (**never `width`** — layout thrash). `transform-origin` left / right respectively. `scaleX = pct/100`.
- **Timing:** `SPRING.gentle` (`stiffness:120, damping:20`).
- **Labels:** center counters use `AnimatedNumber format="pct"`.
- **Polish:** neon divider = thin gradient element with `box-shadow` glow (static). Sheen sweep = CSS `@keyframes translateX` on a skewed white-gradient overlay, `mix-blend-mode: overlay`.

### 3.6 `RadialGauge` — xG, possession %, pass accuracy, stamina
SVG (resolution-independent → 4K-safe).

- **Props:** `value: number` (0–1), `label`, `color`, `size?`, `needle?: boolean`.
- **Behavior:** grey track `<circle>` + colored progress `<circle>`, `strokeDasharray = C = 2πR`, animate `strokeDashoffset` from `C` → `C*(1-value)`. `strokeLinecap:round`. `rotate(-90)` group so 0% starts at top.
- **Timing:** CSS `transition: stroke-dashoffset .9s cubic-bezier(.16,1,.3,1)`; needle variant rotates a `<g>` with `SPRING.gauge`.
- **Center number:** `AnimatedNumber`.
- **Glow:** CSS `filter: drop-shadow()` on the SVG (static) — do NOT animate per-frame `feGaussianBlur`.

```typescript
const R=80, C=2*Math.PI*R;
<circle r={R} cx={100} cy={100} fill="none" stroke="url(#g)" strokeWidth={12}
  strokeLinecap="round" strokeDasharray={C}
  style={{ strokeDashoffset: C*(1-value),
           transition:"stroke-dashoffset .9s cubic-bezier(.16,1,.3,1)" }}/>
```

### 3.7 `MomentumGraph` — rolling attack-pressure timeline (Canvas 2D)
Dense/streaming → Canvas, not SVG. Redraw whole canvas each frame from the shared RAF clock.

- **Props:** `samples: RingBuffer` (±y = which team presses), `homeColor`, `awayColor`.
- **Behavior:** ring buffer (~one sample/10s → ~540 pts). Split fill above/below zero, two team colors, gradient vertical fade to transparent. Smooth incoming values with EMA / Catmull-Rom→bezier; interpolate newest point toward target over ~500ms so the line eases not snaps. Pulsing "live" playhead dot (radial gradient, radius `Math.sin(t)`).
- **DPI (crisp 4K):** `canvas.width = cssW*dpr; canvas.height = cssH*dpr; ctx.setTransform(dpr,0,0,dpr,0,0)`. For OBS hard-set `dpr` to 1 or 2 to bound cost.
- **Perf:** group by `strokeStyle`; avoid `shadowBlur` on big fills (fake glow with a second translucent stroke or a pre-blurred offscreen sprite). Consider `OffscreenCanvas` + worker if main thread contends.

### 3.8 `StaggerReveal` — lineups, stat grids, ticker items
Parent/child variants; children inherit parent's `animate` via variant-name propagation (children need only `variants`).

```typescript
export const listContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: STAGGER.base, delayChildren: 0.15 } },
};
export const listItem: Variants = {
  hidden: { opacity: 0, y: 24, filter: "blur(6px)" },
  show:   { opacity: 1, y: 0, filter: "blur(0px)",
            transition: { duration: DUR.base, ease: EASE.broadcast } },
};
```
- **Props:** `items`, `as?`, `trigger?: "scene" | "inView"`.
- **Scene-triggered:** `initial="hidden" animate="show"`. **On-scroll:** `whileInView="show" viewport={{ once:true, amount:0.3 }}`.
- **Reverse exit:** `staggerChildren:0.04, staggerDirection:-1` in exit variant.
- **Ticker / lower-third entrance:** `x:-60→0` + `skewX:[-8,0]` — slide-and-straighten wipe.

### 3.9 `TiltCard` — player/fixture/sponsor tiles
Idle float loop + optional pointer 3D tilt via `useMotionValue`/`useSpring`/`useTransform` (no re-renders).

- **Props:** `interactive?: boolean` (default false for livestream — no cursor), `glow?`.
- **Behavior:** `rotateY [-12,12]`, `rotateX [10,-10]` from pointer; `transformPerspective:900` inline (per-card 3D space); `[transform-style:preserve-3d]`; cursor-tracking neon glare span.
- **Livestream mode (no cursor):** drop pointer tilt; keep idle float `y:[0,-8,0]` `duration:4` + slow auto-tilt `rotateY:[-6,6,-6]` `duration:8`.
- **Hover:** `SPRING.card`, `scale:1.03`, gold glow `boxShadow:"0 0 40px -8px rgba(255,212,74,.6)"`.

### 3.10 `GoalCelebration` — high-impact overlay
GSAP timeline (choreographed) + Framer badge pop; can interrupt current scene.

- **Behavior:** zoom-punch hero (`scale:1.35→1, blur(20px)→0, autoAlpha 0→1, expo.out 0.8s`), headline `yPercent:120→0` `broadcastIn` `<0.15`, stat lines stagger `0.08`. Badge/score uses `EASE.overshoot`. Optional R3F particle burst driven by `useFrame` (GSAP flips a Zustand flag via `.call()`).
- **Interrupt current scene:** `masterTl.timeScale(3).play("exit")` fast-forwards the running scene out, then jump to goal scene.

---

## 4. Scene-transition orchestration (synced with the rotation engine)

One **master timeline per scene**, assembled from the paused-timeline factories. A scheduler (Zustand + GSAP `delayedCall`) advances scenes. **Disable ScrollTrigger entirely** — everything is time/event-driven.

```typescript
function buildScene(scene) {
  const master = gsap.timeline({ paused: true });
  master
    .add(sceneWipe(scene.prev, scene.el, scene.wipe), 0)   // transition in
    .add(cameraFlyToStadium(), 0.4)                        // camera starts under the wipe
    .add(lowerThird(scene.scoreBar).play(), 1.2)           // score bug slides in
    .add(zoomPunch(scene.hero), 1.6)                       // hero reveal
    .addLabel("hold", 3.0)                                 // scene fully assembled
    .addLabel("exit", "+=12")                              // dwell (data-driven per scene type)
    .add(() => lowerThird(scene.scoreBar).play("out"), "exit")
    .add(sceneWipe(scene.el, scene.next, scene.wipe), "exit+=0.2");
  return master;
}

function playNext(scene) {
  const tl = buildScene(scene);
  tl.eventCallback("onComplete", () => { tl.kill(); playNext(getNextSceneFromStore()); });
  tl.play();
}
```

**Camera ↔ R3F sync (the hard part):** GSAP animates a module-scope proxy `cam`; `useFrame` reads it and writes `camera.position`/`lookAt`/`fov`. GSAP must NOT touch `camera.*` directly (separate loops → tearing). Fire DOM reveals at exact camera keyframes with `addLabel` + `.call()`:
```typescript
master.add(cameraFlyToStadium(), 0)
      .add(zoomPunch(heroCardEl), 1.4)
      .call(() => setOverlayState("visible"), [], 1.4);   // triggers Framer via Zustand
```

**Dwell time** comes from data (goal scene holds longer than a stat scene) — store per-scene-type durations in config.

**Framer path vs GSAP path:** simple content swaps use `SceneHost` (`AnimatePresence mode="wait"`); scenes that move the 3D camera or choreograph score-bug + hero + particles together use the GSAP master. Never both on the same scene root.

---

## 5. 60fps / OBS / 24-7 stability rules

**Transform-only:**
- Animate **only `transform`, `opacity`, `filter`**. Banned in hot paths: `width/height/top/left/margin`, animated `box-shadow`, animated `filter: blur()`, `backdrop-filter` on large moving layers.
- Use Framer `layout` prop for size/position changes (it converts to transforms). GSAP: `xPercent/yPercent/scale/autoAlpha`, never `left/top/width`.
- Glassmorphism `backdrop-blur` on **static** panels only — never animate its radius or move a huge blurred layer.

**Layers / will-change:**
- `will-change: transform` (or `transform, opacity`) on persistently-animating nodes; **remove when idle** (VRAM cost). GSAP: reset `willChange:"auto"` in `onComplete`.
- Force GPU compositing on animated layers (`translateZ(0)` where needed).

**No re-renders on frames:**
- Prefer `MotionValue`/`useSpring`/`useTransform` (Framer) and refs (canvas) over React state for anything updating every frame (clock, count-up, tilt, momentum). One shared RAF clock.
- React Query `refetchInterval` 10–15s, `structuralSharing` on; feed results into the Zustand **target** store, not directly into animated props.

**Blur / 4K:**
- Runtime blur ≤ 12px, off large surfaces; gate behind `is4K` flag or pre-bake into background images. Blur is the #1 4K FPS killer.
- R3F: `dpr={[1,2]}`, `<AdaptiveDpr>`; keep viz overlays in DOM/SVG above the canvas, not inside WebGL.

**OBS specifics:**
- `<MotionConfig reduceMotion="never">` at root (force animations on — some capture setups falsely report `prefers-reduced-motion`).
- `gsap.ticker.fps(60)` + `gsap.ticker.lagSmoothing(0)` (prevents visible jump after a GC stall over long runs).
- Browser source: 60fps, 1920×1080 or 3840×2160, hardware accel on, "shutdown source when not visible" OFF.
- **Pre-warm** each transition once invisibly at boot: `tl.progress(1).progress(0)` so first real play doesn't jank compiling shaders/layers.

**24/7 memory (imperative timelines leak over hours):**
- `tl.kill()` every completed scene timeline and null refs. `useGSAP` auto-reverts on unmount, but director-loop timelines are created imperatively — kill them manually.
- **Never `.repeat(-1)` the master** — rebuild each scene fresh from live data (infinite-repeat holds stale data + drifts).

**Never read layout inside RAF** (`offsetWidth` etc.) → forced reflow. Batch DOM writes.

**Profiling:** DevTools Performance ≤16.6ms/frame; layout (purple) & paint (green) bars near-zero in hot loops. Use Rendering > Frame Rendering Stats overlay while composing in OBS.

---

## 6. Files a dev creates

```
lib/motion/tokens.ts          EASE / SPRING / DUR / STAGGER / variants
lib/motion/gsapEase.ts        CustomEase registration (mirror of tokens)
lib/motion/transitions.ts     sceneWipe / zoomPunch / lowerThird factories (paused tls)
lib/motion/director.ts        buildScene / playNext scheduler
hooks/useRafClock.ts          single shared RAF loop (Zustand)
hooks/useAnimatedNumber.ts    imperative count-up (canvas/DOM)
hooks/usePrevious.ts
store/vizStore.ts             Zustand targets, fed by React Query
components/motion/AnimatedNumber.tsx
components/motion/StandingsTable.tsx   (RankFlip)
components/motion/SceneHost.tsx
components/motion/StaggerReveal.tsx
components/motion/TiltCard.tsx
components/motion/GoalCelebration.tsx
components/viz/PossessionBar.tsx
components/viz/RadialGauge.tsx
components/viz/MomentumCanvas.tsx
components/viz/StatBarChart.tsx        (SVG ≤20 nodes / Canvas >30)
components/three/CameraRig.tsx         (reads GSAP cam proxy in useFrame)
```
Momentum + any >30-node chart = Canvas; everything else = SVG/DOM with transform-only animation. All animation components `"use client"`.
