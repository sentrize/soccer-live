# ARCHITECTURE.md — Football World Cup Live (24/7 Broadcast Web Platform)

Stack: Next.js 15 (App Router) · TypeScript · Tailwind · Framer Motion · React Three Fiber/Three.js · GSAP · Zustand · TanStack Query v5 · Lucide.
Target: OBS browser-source capture → YouTube livestream. Fixed 1920×1080 (4K-scalable) stage, 60 FPS, flat-memory 24/7.
Context: 2026 World Cup = 48 teams, 12 groups of 4, 104 matches, group → R32 → R16 → QF → SF → final.

---

## 1. ROUTE MAP & SERVER/CLIENT STRATEGY

### 1.1 Routes

| Route | Purpose | Render mode |
|---|---|---|
| `/` | Main dashboard hub — HUD + all widgets, operator-facing preview | Server shell + client islands |
| `/broadcast` | Fullscreen chrome-less kiosk — **OBS capture target**. Persistent `<Canvas>` + scene director + HUD overlays | Server shell, client-heavy |
| `/team/[id]` | Team profile — squad, fixtures, group standing | Server (SSG via `generateStaticParams`) + client live widgets |
| `/match/[id]` | Single match detail — live scorebug, events, stats, lineups | Server shell + client live widgets |

### 1.2 The core rule (Next.js 15)

- **Server Components by default.** Every `page.tsx`/`layout.tsx` is a Server Component that: fetches initial data for first paint, sets metadata, runs `generateStaticParams`.
- **Client boundaries LOW in the tree.** A Server page renders `<LiveMatchStage initialMatch={...} matchId={id} />` — never a whole `"use client"` page.
- **`params`/`searchParams` are Promises** — always `await` them (Server) or `use()` them (Client). Codemod: `npx @next/codemod@canary next-async-request-api .`
- **`searchParams` opts the whole route into dynamic rendering** — isolate it in a small Suspense-wrapped child so the rest stays static/ISR.
- **`viewport`/`themeColor` are a separate export**, not part of `metadata` (breaking change).

```tsx
// app/match/[id]/page.tsx  (Server Component)
export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;                 // NEXT 15: params is a Promise
  const match = await getMatch(id);            // initial SSR data for instant paint
  return <LiveMatchStage initialMatch={match} matchId={id} />;  // client island hydrates + subscribes
}
```

### 1.3 3D canvas — dynamic import `ssr:false` (the shaping constraint)

`ssr:false` in `next/dynamic` is **only valid inside a `"use client"` module** in App Router. Three-layer pattern:

```tsx
// 1. components/three/BroadcastScene.tsx   — the actual R3F canvas
"use client";
import { Canvas } from "@react-three/fiber";
export default function BroadcastScene() {
  return <Canvas frameloop="demand" dpr={[1, 2]}>{/* CameraRig + SceneRenderer */}</Canvas>;
}

// 2. components/three/SceneLoader.tsx       — client wrapper that owns ssr:false
"use client";
import dynamic from "next/dynamic";
const BroadcastScene = dynamic(() => import("./BroadcastScene"), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-[#05060a]" />,  // broadcast-safe, no spinner
});
export default function SceneLoader(props: SceneProps) { return <BroadcastScene {...props} />; }

// 3. app/broadcast/page.tsx (Server) renders <SceneLoader /> + <HudLayer />
```

- **Why:** Three.js/WebGL touch `window`/`document` → SSR crashes; `ssr:false` ships browser-only AND code-splits the ~600KB–1MB Three bundle off the critical path so the 2D HUD paints first.
- **ONE persistent `<Canvas>`** lives in the broadcast layout. Scenes swap *contents* via director state — never mount/unmount canvases (browsers evict WebGL contexts after ~8–16 → dead stream over days).
- **Idle-prefetch next scene bundle:** `requestIdleCallback(() => import('./scenes/Standings'))`.

### 1.4 Server vs Client cheat-sheet

- **Server:** page/layout shells, initial data fetch, metadata, `generateStaticParams`, `generateMetadata`.
- **Client (`"use client"`):** anything touching Three/R3F/GSAP/Framer/Zustand/React Query hooks/`useEffect` polling/`window`.
- Client components can render Server-passed `children` — keep `<Providers>` the single root client boundary.

---

## 2. FOLDER / FILE STRUCTURE

```
soccer/
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── package.json
│
├── app/
│   ├── layout.tsx                 # Server: fonts, <Providers>, metadata, viewport
│   ├── page.tsx                   # / main dashboard (Server shell)
│   ├── providers.tsx              # "use client": QueryClientProvider + store bootstrap
│   ├── globals.css                # Tailwind + CSS vars (neon/gold palette, glass tokens)
│   ├── fonts.ts                   # next/font (Inter + local BroadcastDisplay)
│   ├── loading.tsx                # broadcast-safe skeleton
│   ├── error.tsx                  # "use client": auto-retry via reset() on timer
│   ├── not-found.tsx
│   │
│   ├── broadcast/
│   │   ├── layout.tsx             # Server: fixed 1920×1080 chrome-less stage
│   │   └── page.tsx               # OBS target: <SceneLoader/> + <HudLayer/> + <Director/>
│   │
│   ├── team/[id]/
│   │   ├── page.tsx               # Server: generateStaticParams + generateMetadata
│   │   └── loading.tsx
│   │
│   ├── match/[id]/
│   │   ├── page.tsx
│   │   └── loading.tsx
│   │
│   └── api/
│       ├── live/route.ts          # GET aggregated live snapshot (cache: no-store)
│       └── revalidate/route.ts    # POST on-demand ISR trigger (webhook)
│
├── components/
│   ├── three/
│   │   ├── BroadcastScene.tsx     # "use client" Canvas (frameloop=demand)
│   │   ├── SceneLoader.tsx        # "use client" dynamic ssr:false wrapper
│   │   ├── CameraRig.tsx          # pure consumer of director state (useFrame lerp)
│   │   ├── SceneRenderer.tsx      # AnimatePresence-style 3D content swap
│   │   ├── scenes/                # per-scene 3D content (Stadium, Globe, Bracket3D…)
│   │   ├── primitives/            # shared meshes, particle field, shader bg
│   │   └── assets.ts              # module-scope geometries/materials + preload/clear
│   │
│   ├── hud/                       # 2D DOM broadcast graphics (layered above canvas)
│   │   ├── HudLayer.tsx
│   │   ├── Scorebug.tsx           # transient clock via subscribe → DOM ref
│   │   ├── LowerThird.tsx
│   │   ├── Ticker.tsx             # CSS/GSAP scroll, ring-buffer data
│   │   ├── StandingsTable.tsx
│   │   ├── Bracket.tsx
│   │   ├── TopScorers.tsx
│   │   ├── StatsSpotlight.tsx
│   │   └── GoalOverlay.tsx        # AnimatePresence interrupt overlay
│   │
│   ├── operator/
│   │   └── OperatorPanel.tsx      # hidden off-canvas keyboard controls (not OBS-captured)
│   └── ui/                        # buttons, glass cards, badges (Lucide icons)
│
├── store/
│   ├── index.ts                   # create() + subscribeWithSelector, combines slices
│   ├── slices/
│   │   ├── scene.ts               # director state machine slice
│   │   ├── clock.ts
│   │   ├── ticker.ts
│   │   ├── overlay.ts
│   │   ├── eventQueue.ts
│   │   └── config.ts
│   └── director/
│       ├── machine.ts             # reducer + transition table
│       ├── pickNext.ts            # weighted deterministic selection
│       ├── scenes.catalog.ts      # SceneDef[] metadata (weights, dwell, cooldown)
│       ├── transitions.ts         # GSAP timeline + TRANSITION_DONE
│       └── loop.ts                # single RAF: TICK dispatch + clock interpolation
│
├── data/
│   ├── queryClient.ts             # QueryClient factory (broadcast defaults)
│   ├── keys.ts                    # qk key factory
│   ├── hooks.ts                   # useLiveMatches, useMatch, useStandings, …
│   ├── bridge.ts                  # QueryCache subscribe → eventQueue.enqueue
│   ├── goalEvents.ts              # diff prev/next snapshot → domain events
│   └── simulation/
│       ├── engine.ts              # singleton sim: advances match state on tick
│       ├── seed.ts                # 48-team / 12-group fixtures + rng
│       └── types.ts
│
├── lib/
│   ├── format.ts                  # fmt(ms), tabular-nums helpers
│   ├── rng.ts                     # mulberry32 seeded PRNG
│   ├── easing.ts                  # easeInOutCubic etc.
│   └── constants.ts               # STAGE_W=1920, STAGE_H=1080, cadences
│
├── types/                         # shared domain types (Match, Team, MatchEvent…)
└── public/
    ├── _fonts/                    # self-hosted woff2 (zero network for OBS)
    ├── models/                    # .glb (draco/ktx2 compressed)
    └── crests/                    # team crests (webp)
```

---

## 3. STATE: ZUSTAND + REACT QUERY

### Golden rule — separation of concerns
- **React Query = server/simulation state** (matches, scores, standings, events). Anything that "arrives" over time.
- **Zustand = client/UI/broadcast state** (active scene, ticker index, overlay visibility, clock, config).
- **Never mirror RQ data into Zustand for rendering.** Read match data from RQ hooks; read UI state from Zustand.
- **Only allowed RQ→Zustand bridge:** derived *events* (goal, card) pushed into `eventQueue` via a single global `QueryCache.subscribe` — never per-component.

### 3.1 Zustand store (single store, sliced, `subscribeWithSelector`)

```ts
// store/index.ts
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';

export const useStore = create<Store>()(
  subscribeWithSelector((...a) => ({
    ...createSceneSlice(...a),
    ...createClockSlice(...a),
    ...createTickerSlice(...a),
    ...createOverlaySlice(...a),
    ...createEventQueueSlice(...a),
    ...createConfigSlice(...a),
  }))
);
```

| Slice | State | Actions | Notes |
|---|---|---|---|
| `scene` (director) | `phase`, `current`, `next`, `sceneEnteredAt`, `dwellDeadline`, `transitionProgress`, `history[6]`, `lastShownAt`, `interruptQueue`, `rngSeed`, `pinnedScene` | `setScene`, `pickNext`, `forceScene`, `pin/unpin`, `pause/resume` | State machine — see §4. |
| `clock` | `matchClockMs`, `isRunning`, `lastSyncPerf` | `setClock`, `syncOffset` | **Never `setState` at 60fps** — store authoritative value only, interpolate in RAF. |
| `ticker` | `items[]`, `index`, `speedPxPerSec` | `setItems`, `advance` | `items` is a fixed-size ring buffer. Scroll is CSS/GSAP; only data-window index in store. |
| `overlay` | `lowerThird:{visible,payload}`, `scorebug:{visible}`, `statPanel:{…}` | `showLowerThird`, `hideAll` | Booleans + payload only. |
| `eventQueue` | `pending: MatchEvent[]` (cap 3) | `enqueue`, `dequeue`, `clear` | FIFO — the RQ→animation bridge lands here. |
| `config` | `quality:'1080p'|'4k'`, `reducedMotion`, `selectedMatchId` | setters | Rarely changes. |

Discipline:
- **Atomic primitive selectors only.** `useStore(s => s.activeScene)`. Object selectors WITHOUT `useShallow` return a fresh ref each pass → infinite-loop crash (v5 `useSyncExternalStore`). Group only via `useStore(useShallow(s => ({...})))`.
- Actions defined once, stable refs — selecting an action never re-renders.
- Flat primitives where possible.

### 3.2 React Query setup

```ts
// data/queryClient.ts
new QueryClient({
  defaultOptions: { queries: {
    staleTime: 1000,
    gcTime: 5 * 60_000,                 // bounded — 24/7 tab, prevent unbounded cache growth
    refetchOnWindowFocus: false,        // OBS never "focuses"
    refetchIntervalInBackground: true,  // CRITICAL: OBS tab may be backgrounded
    retry: 3,
    retryDelay: (n) => Math.min(1000 * 2 ** n, 15000),
    structuralSharing: true,            // stable refs → fewer renders
    // notifyOnChangeProps default ('tracked') — do NOT set 'all' (idle panels would re-render on isFetching)
  }},
});
```
Instantiate inside `useState(() => …)` in `providers.tsx`, never at module scope.

Query keys (factory, no string drift):
```ts
export const qk = {
  matches: {
    all: ['matches'] as const,
    live: () => [...qk.matches.all, 'live'] as const,
    byId: (id: string) => [...qk.matches.all, 'detail', id] as const,
    events: (id: string) => [...qk.matches.all, id, 'events'] as const,
  },
  standings: (group?: string) => ['standings', group ?? 'all'] as const,
  stats: (id: string) => ['stats', id] as const,
  bracket: ['bracket'] as const,
};
```

Refetch cadence (fast live, slow static; adaptive stops finished matches):

| Query | interval | notes |
|---|---|---|
| `matches.live()` | 2000 ms | score/clock heartbeat |
| `matches.events(id)` | 1500 ms (only when `id===selectedMatchId` & LIVE) | drives goal/card animations |
| `standings()` | 30000 ms | cheap recompute |
| `stats(id)` | 10000 ms | possession/shots |
| `bracket` | 60000 ms | knockout structure |

```ts
refetchInterval: (query) => {
  const d = query.state.data;
  if (!d) return 2000;
  if (d.status === 'FINISHED') return false;    // stop polling finished matches
  if (d.status === 'HALFTIME') return 15000;
  return 2000;
},
```

Render-boundary discipline (biggest wins):
- `structuralSharing` keeps identity for unchanged rows → a scorebug for one match doesn't re-render when another updates.
- **`select` narrows at query level:** `useQuery({ queryKey: qk.matches.live(), select: all => all.find(m => m.id === matchId) })` → stable ref, no render until *that* match changes.
- Split queries by cadence so 2s live doesn't cross-trigger the 30s standings panel.
- `React.memo` heavy panels — `select` stable refs make memo actually hold.
- Scene-entry data → `useSuspenseQuery`; per-second live updates → `useQuery` (non-suspending) so refetches never re-trigger the Suspense fallback mid-scene.

### 3.3 Simulation → React Query (Pattern B: sim pushes, RQ is the store)

```ts
// data/simulation/engine.ts advances match state on its own interval, then:
sim.on('tick', (snapshot) => queryClient.setQueryData(qk.matches.live(), snapshot));
sim.on('goal', (e) =>
  queryClient.setQueryData(qk.matches.events(e.matchId), (old = []) => [...old.slice(-49), e]));  // ring-capped
```
- Components `useQuery({ queryKey: qk.matches.live() })` (no-op/absent queryFn — always pushed). `setQueryData` runs structural sharing → stable refs for untouched matches, zero polling jitter.
- Pattern A (async `queryFn` re-reading `sim.getLiveSnapshot()` on `refetchInterval`) only for cheap static things like standings recompute.

### 3.4 RQ → Zustand event bridge (single global subscription)

```ts
// data/bridge.ts
let lastSeen = '';
queryClient.getQueryCache().subscribe((event) => {
  if (event.type === 'updated' &&
      event.query.queryKey[0] === 'matches' &&
      event.query.queryKey.includes('events')) {
    const evs = event.query.state.data as MatchEvent[];
    const latest = evs?.at(-1);
    if (latest && latest.id !== lastSeen) {
      lastSeen = latest.id;
      useStore.getState().enqueue(latest);   // director consumes → animates
    }
  }
});
```

---

## 4. SCENE ROTATION ENGINE (state machine)

Single Zustand director slice drives a deterministic scheduler. RQ feeds data; the store decides *what's on screen*; `CameraRig` + `SceneRenderer` are pure consumers. One RAF loop dispatches `TICK`.

### 4.1 Scene catalog (12 scenes)

```ts
type SceneId =
  | 'intro' | 'live-match' | 'multi-live' | 'goal-replay' | 'match-preview'
  | 'group-standings' | 'bracket' | 'top-scorers' | 'stats-spotlight'
  | 'schedule' | 'news-ticker' | 'world-map';

interface SceneDef {
  id: SceneId; baseWeight: number; minDwellMs: number; maxDwellMs: number;
  camera: CameraPreset; transitionIn: TransitionId;
  requiresData: (s: FeedSnapshot) => boolean;   // eligibility gate
  cooldownMs: number;                            // min gap before repeat
}
```

| Scene | baseWeight | minDwell | maxDwell | cooldown |
|---|---|---|---|---|
| intro | 2 | 8s | 12s | 300s |
| live-match | 10 | 25s | 45s | 20s |
| multi-live | 8 | 30s | 40s | 45s |
| goal-replay | — (interrupt only) | 10s | 15s | 8s |
| match-preview | 6 | 25s | 35s | 90s |
| group-standings | 5 | 30s | 40s | 60s |
| bracket | 5 | 25s | 35s | 90s |
| top-scorers | 4 | 20s | 30s | 120s |
| stats-spotlight | 4 | 25s | 35s | 90s |
| schedule | 3 | 20s | 30s | 120s |
| news-ticker | 3 | 20s | 30s | 90s |
| world-map | 3 | 20s | 30s | 180s |

Base 30s auto-switch is the default dwell; `min/maxDwell` clamp it; live weighting overrides selection frequency.

### 4.2 Phases & transition table

```ts
type DirectorPhase =
  | 'BOOT'          // no data → force intro
  | 'PLAYING'       // normal auto-rotation
  | 'HOLDING'       // manual pin: no auto-rotate
  | 'INTERRUPTED'   // goal/red-card overlay owns screen
  | 'PAUSED'        // operator pause: freeze scheduler + timers
  | 'TRANSITIONING';// mid-transition lock (~900ms, no new decisions)
```

| From | Event | Guard | To | Action |
|---|---|---|---|---|
| BOOT | TICK | `feed.ready` | TRANSITIONING | `next=pickNext()` |
| PLAYING | TICK | `now ≥ dwellDeadline` | TRANSITIONING | `next=pickNext()` |
| PLAYING | GOAL | `elapsed ≥ minDwell OR priority≥HIGH` | INTERRUPTED | push overlay, snapshot `resumeTo=current` |
| PLAYING | GOAL | `elapsed < minDwell` | PLAYING | `interruptQueue.push` (defer) |
| PLAYING | PIN(id) | scene eligible | HOLDING | `current=id, pinnedScene=id` |
| TRANSITIONING | TRANSITION_DONE | — | PLAYING | commit `current=next`, reset timers |
| TRANSITIONING | GOAL | — | TRANSITIONING | queue (never interrupt a transition) |
| INTERRUPTED | OVERLAY_DONE | queue empty | TRANSITIONING→resumeTo | pop, `next=resumeTo` (or `pickNext()` if stale) |
| INTERRUPTED | OVERLAY_DONE | queue non-empty | INTERRUPTED | show next queued goal |
| HOLDING | UNPIN | — | PLAYING | `pinnedScene=null`, fresh dwell |
| * | PAUSE | — | PAUSED | freeze: store `remainingMs = dwellDeadline − now` |
| PAUSED | RESUME | — | prev phase | `dwellDeadline = now + remainingMs` |
| * | FORCE(id) | — | TRANSITIONING | operator override |

**Single clock:** one `requestAnimationFrame` loop (`store/director/loop.ts`) dispatches `TICK` each frame and computes `transitionProgress`. No per-scene `setInterval` (avoids drift, honest 60 FPS pacing). Pause stops advancing the accumulator. Everything uses `performance.now()` deltas — `document.hidden` (backgrounded OBS tab) must NOT pause; wall-clock delta keeps timing accurate.

### 4.3 `pickNext()` — weighted deterministic selection

```ts
function pickNext(s: DirectorState, feed: FeedSnapshot): SceneId {
  const now = performance.now();
  const candidates = SCENES.filter(def =>
    def.id !== 'goal-replay' &&
    def.id !== s.current &&                          // no immediate repeat
    def.requiresData(feed) &&                        // eligibility gate
    now - (s.lastShownAt[def.id] ?? 0) >= def.cooldownMs);

  const scored = candidates.map(def => ({
    id: def.id,
    w: def.baseWeight * liveMultiplier(def, feed) * recencyPenalty(def, s),
  }));
  return weightedPick(scored, mulberry32(s.rngSeed++));   // seeded, deterministic
}
```

`liveMultiplier` — the weighting-toward-live core:
```ts
function liveMultiplier(def: SceneDef, feed: FeedSnapshot): number {
  const liveCount = feed.matches.filter(m => m.status === 'LIVE').length;
  const recentGoal = feed.matches.some(m => feed.now - m.lastGoalAt < 120_000);
  switch (def.id) {
    case 'live-match':      return liveCount >= 1 ? 3.0 : 0;   // gated off if none live
    case 'multi-live':      return liveCount >= 2 ? 2.5 : 0;
    case 'stats-spotlight': return liveCount >= 1 ? 1.8 : 0.6;
    case 'match-preview':   return feed.hasKickoffSoon(30*60_000) ? 2.0 : 0.4;
    case 'schedule':        return liveCount === 0 ? 1.5 : 0.7; // filler when quiet
    case 'intro':           return liveCount === 0 ? 1.0 : 0.1;
    default:                return recentGoal ? 1.2 : 1.0;
  }
}
```
- `recencyPenalty`: `0.15` if scene in `history` (last 6), else `1.0` — soft anti-repetition.
- **Determinism:** `mulberry32(seed)` seeded from a fixed constant at BOOT; persist `rngSeed` to `localStorage` so a mid-stream refresh resumes the sequence.
- **Which live match** inside `live-match`: max `matchHeat = goalsLast5min*4 + isKnockout*3 + redCards*2 + closeScore*1`, tie-break by `matchId`.

### 4.4 Goal-celebration interrupt

- Feed layer (`data/goalEvents.ts`) diffs RQ snapshots → emits `{type:'GOAL', matchId, scorer, minute, priority}`. `priority='HIGH'` for knockout goal / 85'+ winner / equalizer.
- HIGH → **immediate cut** even mid-dwell. NORMAL → respects `minDwell`, else deferred to `interruptQueue`.
- `goal-replay` is **never** in `pickNext` — only reachable via interrupt.
- Auto-dismiss after 10–15s → fast transition back to `resumeTo` (or `pickNext()` if that match ended).
- **Debounce/coalesce:** two goals within 3s collapse into one overlay (VAR/quick reply). Queue cap 3; drop oldest NORMAL on overflow.
- Red card / penalty reuse the same interrupt channel with their own overlay + priority.

### 4.5 Camera + UI coordination (one clock drives both)

```ts
// CameraRig.tsx — inside useFrame, pure consumer
const { current, next, phase, transitionProgress: t } = useStore(useShallow(s => ({...})));
if (phase === 'TRANSITIONING') {
  const e = easeInOutCubic(t);
  camera.position.lerpVectors(CAMERA[current].pos, CAMERA[next].pos, e);
  camera.fov = THREE.MathUtils.lerp(CAMERA[current].fov, CAMERA[next].fov, e);
  camera.updateProjectionMatrix();
}
```
~900ms transition timeline (single GSAP tween drives `transitionProgress` → R3F and Framer both read that one value):
```
0ms      PLAYING→TRANSITIONING, next set
0–250    OUTGOING UI exits (Framer exit: y+blur+opacity)
100–800  CAMERA lerps from→to
250      3D content swaps at camera midpoint (occluded)
450–900  INCOMING UI enters (staggered children)
900      TRANSITION_DONE → commit current=next
```
- HUD via `<AnimatePresence mode="wait">` keyed on `current`.
- INTERRUPTED: camera punch-in only (`fov −8`, dolly +0.5); overlay is a DOM layer above canvas.
- `prefers-reduced-motion`/perf fallback: collapse camera lerp to 150ms crossfade, identical timings so the machine is unaffected.
- Preload: fire `TRANSITIONING` one frame early to warm next-scene textures/geometry.

### 4.6 Edge cases
- **No live matches:** live-match/multi-live multipliers → 0 (excluded); rotation falls to standings/bracket/schedule/preview/news.
- **Feed stale/error > 60s:** banner + restrict to non-live scenes (bracket, top-scorers, world-map) from last-good cache.
- **All on cooldown:** relax cooldown for the single highest-weight candidate (guaranteed pick).
- **Deterministic recovery:** persist `{rngSeed, current, sceneEnteredAt}` to `localStorage` each commit → resume exact sequence after crash/refresh.

### 4.7 Operator controls (`components/operator/OperatorPanel.tsx`, off-canvas, not OBS-captured)
`Space`=pause/resume · `→`=force next · `1–9/0`=FORCE(sceneId) · `P`=pin/unpin · `G`=inject test goal. Interrupts still queue while PAUSED, shown on resume.

---

## 5. PERFORMANCE ARCHITECTURE (60 FPS + flat memory, 24/7)

Overriding constraint: this runs for **days/weeks**. A leak invisible in a 5-min demo crashes the stream at hour 30. Two golden rules: **zero allocation in hot paths**; **every `new` has a matching `dispose`, every subscription a matching teardown.**

### 5.1 Keep the Three render loop independent of React state (most important)
- **React must never re-render for animation.** Data flows into Three by *mutating refs* inside `useFrame`, never `setState`.
- Bridge live data via **non-reactive** `useStore.getState()` inside `useFrame` (no subscription, no re-render):
```tsx
useFrame((_, delta) => {
  const { matchClockMs, isRunning } = useStore.getState();  // getState, NOT the hook
  ref.current.rotation.y += delta * 0.3;
});
```
- **Never** pass rapidly-changing values as R3F props (`position={[x,...]}`) — reconciles every frame. Mutate `ref.current.position.set(...)`.
- `<Canvas frameloop="demand">` + `invalidate()` for mostly-static scenes; `"always"` only for genuinely continuous motion (particle field, shader bg).
- GSAP/Framer that touch Three: animate plain objects/refs, read them in `useFrame` — don't route through React state.

### 5.2 Live clock at 60 FPS — transient updates, zero renders
Store the authoritative clock only (updated ~1–2s on sim tick); interpolate in RAF; push to DOM via `subscribe`:
```tsx
function Scorebug() {
  const timeRef = useRef<HTMLSpanElement>(null);
  useEffect(() => useStore.subscribe(
    (s) => s.matchClockMs,
    (ms) => { if (timeRef.current) timeRef.current.textContent = fmt(ms); }
  ), []);
  return <span ref={timeRef} className="font-display tabular-nums" />;
}
```
Render-boundary map: scores → RQ `select` (~2s, scoped) · **clock → subscribe+ref (no render)** · 3D backdrop → `useFrame`+`getState` (no render) · scene change → atomic selector · ticker scroll → CSS/GSAP RAF (no render) · goal overlay → eventQueue selector + AnimatePresence · standings → RQ (~30s)+memo. Rule: changes ≥10×/sec → refs+RAF+getState (no render); every few seconds → RQ `select` or atomic selector (scoped render). Never mix.

### 5.3 Suspense & code splitting
- **Boundary per independent async unit**, not one top-level boundary — a stalled bracket fetch must not blank the live score.
- Wrap `<Canvas>` children in `<Suspense>` so `useGLTF`/`useLoader` suspend with a fallback mesh, not a white screen.
- Fallbacks **broadcast-safe**: static branded frame at exact final dimensions, never a spinner, reserve size to prevent CLS.
- `useSuspenseQuery` for scene-entry data; `useQuery` (non-suspending) for per-second updates.
- Error boundaries (`react-error-boundary`) around every scene → fall back to a graphic, never crash the tab. `app/error.tsx` auto-retries via `reset()` on a timer.
- 3D + GSAP behind `ssr:false` client wrappers. Route segments auto-split per scene. Idle-prefetch next scene via `requestIdleCallback`.
- Named imports only (`import { Users } from 'lucide-react'`); `experimental.optimizePackageImports: ['lucide-react','framer-motion','@react-three/drei','three']`.

### 5.4 Memoization (surgical, not blanket)
Do: `useMemo` Three geometries/materials/textures (creating per render leaks GPU); `useCallback` for callbacks into memoized/event children; `useMemo` derived HUD data (sorted standings); `React.memo` leaf HUD chips.
Don't: memoize primitive math/cheap JSX; pass inline object/array literals to memoized children; use memo to paper over "state updates every frame" — fix the architecture.
Zustand: narrowest selector + `useShallow` for grouped fields.

### 5.5 Leak-survival checklist (24/7)
GPU/Three:
- Every manual `new THREE.X()` (geometry/material/texture/RenderTarget) → `.dispose()` on unmount. drei `useGLTF`/`useTexture` self-manage; call `useGLTF.clear(url)` for models that won't reappear.
- `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))` — never 4× DPR. For 4K OBS, render at canvas output resolution, don't multiply DPR on top.
- Module-scope scratch vectors — never `new THREE.Vector3()` in `useFrame`:
```ts
const _v = new THREE.Vector3();  // module scope
useFrame(() => { _v.set(x,y,z); mesh.position.copy(_v); });
```
- **One persistent `<Canvas>`**; swap contents, never mount/unmount canvases (context exhaustion over days).
React/timers/listeners:
- Every `setInterval`/`setTimeout`/`requestAnimationFrame`/`addEventListener`/`ResizeObserver`/`EventSource` → cleanup in `useEffect` return.
- RQ `gcTime` bounded (5 min); per-query `staleTime` capped.
- GSAP: `gsap.context()` + `ctx.revert()` on unmount.
- Framer: unmount exiting nodes via `AnimatePresence`.
- **Bounded structures:** ticker/event-log/commentary are fixed-size ring buffers (`arr.slice(-N)`). Append-only over 24h = OOM.
- No long-lived closures/singletons capturing DOM nodes or textures.

### 5.6 Verification before going live
- Run 12–24h in staging with DevTools Performance Monitor: JS heap, DOM nodes, GPU memory must be **flat sawtooth**, not a rising slope.
- 3 heap snapshots (start, +1h, +6h) diffed — watch detached DOM nodes and growing `THREE.*` counts.
- `r3f-perf`/`Stats` overlay in dev only (stripped in prod): draw calls **< ~150**, geometries/textures counts constant, textures compressed (KTX2/Basis).
- Lock 60 FPS — don't let R3F chase 144Hz. Throttle `useFrame` work with an accumulator if source refresh > 60.
- Prefer GPU-composited CSS (`transform`, `opacity`) over layout props for HUD motion; `will-change` sparingly (each layer = VRAM).

### 5.7 `next.config.ts` / root defaults
```ts
experimental: { optimizePackageImports: ['lucide-react','framer-motion','@react-three/drei','three'] },
reactStrictMode: true,   // surfaces double-mount cleanup bugs = exactly the 24/7 leaks
```
- Root layout: `<body className="min-h-screen bg-[#05060a] text-white antialiased overflow-hidden">` (kiosk never scrolls).
- `viewport`: `maximumScale:1, userScalable:false` (lock zoom); broadcast layout `cursor-none select-none`.
- Fonts self-hosted via `next/font/local` (zero network requests for OBS); scores/clock use `font-display tabular-nums` so digits don't jitter.
- Persistent single `<Canvas>` at layout level; HUD is separate DOM layered above via `position`/`z-index`.
```
```
