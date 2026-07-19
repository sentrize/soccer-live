# STREAMING_OPS.md — Football World Cup Live: 24/7 Broadcast Ops Guide

Operations runbook for capturing the `/broadcast` page and livestreaming it to YouTube 24/7 at broadcast quality. Covers OBS setup, `/broadcast` page requirements, 24/7 reliability, and Vercel deployment.

---

## 1. OBS Setup — Capture `/broadcast` and Stream 24/7 to YouTube

### 1.1 Capture method: Browser Source (NOT window/display capture)

Use OBS **Browser Source**. It renders the page inside OBS's own headless Chromium (CEF) — no visible window, no focus/occlusion/minimize failures, no OS popups leaking in, pixel-exact canvas, survives 24/7.

| Criterion | Browser Source ✅ | Window/Display Capture ❌ |
|---|---|---|
| Runs headless (own Chromium) | Yes | No — needs a real visible window |
| Breaks on minimize/occlusion | No | Yes |
| Pixel-exact 1080p/4K canvas | Yes (you set W/H) | Depends on monitor DPI/scaling |
| rAF/timer throttling when unfocused | No (CEF renders offscreen) | Yes (needs anti-backgrounding flags) |
| 24/7 unattended reliability | High | Low |

> If you must use kiosk Chrome + Window Capture instead (e.g. for a browser feature CEF lacks), you MUST pass the three anti-backgrounding flags — see §3.5. Browser Source is strongly preferred and avoids that class of problem entirely.

### 1.2 Browser Source configuration

- **Width / Height**: `1920` × `1080` (1080p) or `3840` × `2160` (4K). Match the canvas EXACTLY — never scale.
- **URL**: your stable custom domain, e.g. `https://live.yourdomain.tv/broadcast`. Never a per-deploy hash URL (`*-abc123.vercel.app`) — those rotate every deploy.
- **FPS**: set to `60` in the source. CEF renders at this FPS.
- **UNCHECK** "Shutdown source when not visible".
- **UNCHECK** "Refresh browser when scene becomes active".
- **CHECK** "Control audio via OBS" only if the page emits crowd audio via `<audio>`/WebAudio (see §1.5 for the recommended alternative).
- **Custom CSS**: leave empty (styling is controlled in-app). Fallback to kill scrollbars: `body{overflow:hidden;margin:0}`.
- Optional page reload path: OBS "Refresh" on the source, scriptable via `obs-websocket` for the external watchdog (§3.2).

### 1.3 Enable Browser Source hardware acceleration (REQUIRED)

**Settings → Advanced → Sources → "Enable Browser Source Hardware Acceleration" = ON.**
A heavy R3F/Three.js/WebGL + GSAP + Framer Motion page cannot hold 60 FPS without it. The old "disable HW accel" advice is for weak GPUs / many sources — a single dedicated 3D page on a capable GPU needs it ON.

- **Machine requirement**: discrete NVIDIA GPU, RTX 3060 or better. Browser Source WebGL + NVENC encode share the GPU; a single dedicated 3D page + NVENC is fine on RTX 3060+.
- If you see WebGL tearing (rare on OBS 30+): add CEF flag `--use-angle=d3d11`.

### 1.4 Video / Output settings (Settings → Video)

| Setting | 1080p60 | 4K60 |
|---|---|---|
| Base (Canvas) Resolution | 1920×1080 | 3840×2160 |
| Output (Scaled) Resolution | 1920×1080 | 3840×2160 |
| Downscale Filter | (none — keep 1:1) | (none) |
| Common FPS Value | **60** | **60** |
| Color Format | NV12 | NV12 |
| Color Space | Rec. 709 | Rec. 709 |
| Color Range | Limited (TV) | Limited (TV) |

Keep **Base = Output** (no scaling) so broadcast graphics stay crisp.

### 1.5 Encoder & bitrate (Settings → Output, mode = Advanced)

**Preferred: NVIDIA NVENC** — zero CPU cost, leaves CPU free for the Next.js server + CEF.

#### NVENC (RTX 30/40/50-series) — recommended

| Setting | 1080p60 | 4K60 |
|---|---|---|
| Encoder | NVENC H.264 | NVENC HEVC (or AV1 on RTX 40/50) |
| Rate Control | **CBR** (required for YouTube) | **CBR** |
| Bitrate | **12,000 Kbps** (9,000–13,000) | **45,000 Kbps** (40,000–51,000) |
| Keyframe Interval | **2 s** (mandatory for YouTube) | **2 s** |
| Preset | **P5** (Quality); P6 if GPU headroom | P5 |
| Tuning | High Quality | High Quality |
| Multipass Mode | **Two Passes (Quarter Resolution)** | Two Passes (Quarter Res) |
| Profile | high | high |
| Look-ahead | Off (unless GPU util < 60%) | Off |
| Psycho Visual Tuning | **On** | On |
| Max B-frames | 2 | 2 |
| B-frame reference mode | Each | Each |

#### x264 (CPU fallback, no NVIDIA GPU) — 1080p only

| Setting | 1080p60 |
|---|---|
| Rate Control | CBR |
| Bitrate | 9,000–12,000 Kbps |
| Keyframe Interval | 2 s |
| CPU Usage Preset | `veryfast` (or `faster` if headroom) |
| Profile | high |
| Tune | none |
| x264 Options | `bframes=2 ref=1` |

> Do NOT use x264 for 4K60 — needs `medium`+ preset and a very-high-core CPU. Use NVENC HEVC/AV1 instead.

- **Codec choice**: H.264 for 1080p (universally compatible, lowest latency). HEVC or **AV1 NVENC** for 4K — AV1 cuts bitrate ~30% for the same quality (RTX 40/50).
- **Bitrate rule**: stream bitrate ≤ 75% of stable upload. 1080p60 needs ~16 Mbps up; 4K60 needs 55–60+ Mbps up. Use wired/enterprise connection; stay at the conservative end for 24/7.

### 1.6 Audio (ambient crowd loop)

**Settings → Audio:** Sample Rate **48 kHz** (never 44.1 for live), Channels **Stereo**.
**Advanced → Audio (encoder):** AAC, **160 Kbps** (128 min).

**Ambient crowd loop — use a dedicated OBS Media Source (recommended for control):**
- Add **Media Source** → local `crowd_ambient_loop.wav` (48 kHz, 24-bit, seamless, 3–5 min long to avoid audible repetition).
- **Check "Loop"**; leave "Restart playback when source becomes active" OFF.
- Author a **crossfade loop** (match start/end waveform) to avoid clicks.
- Add filters on the audio track: **Compressor** (ratio 3:1, threshold −18 dB) + **Limiter** (−1.5 dB) to hold loudness steady 24/7.
- Target integrated loudness **−14 LUFS** (YouTube normalization target); peak ceiling **−1.5 dBTP**.
- Route crowd bed + match-event stingers to **Track 1** (streamed track). Keep separate audio tracks if you'll later duck ambience under commentary.

**Alternative (simplest):** loop the crowd bed via WebAudio inside the page and check "Control audio via OBS" on the Browser Source. One source, always in sync — but less loudness control.

### 1.7 24/7 streaming reliability (OBS-level)

- **Settings → General**: "Automatically start streaming when OBS launches" = ON.
- **Stream → Service**: YouTube – RTMPS. Use a **persistent/reusable stream key** so reconnects resume the same 24/7 broadcast. Enable **"Ignore streaming service setting recommendations"** to allow the 4K bitrate.
- **Settings → Advanced → Network**: "Enable network optimizations" = ON; "Dynamically change bitrate to manage congestion" = ON (drops bitrate instead of frames on network dips).
- **Auto-reconnect** (Advanced): retry delay 10 s, max retries **unlimited**.
- **Process Priority** (Advanced): **Above Normal**.
- **YouTube studio**: stream latency **Normal** (4K forces it), **DVR on**, keep it a permanent live event (don't rely on auto-start/stop).
- **Monitor**: keep the **Stats dock** open (View → Docks → Stats). Watch "Dropped frames (network)" = 0 and "Skipped frames (encoding)" = 0. If encoding skips appear: drop NVENC P6→P5 or lower bitrate.
- **External watchdog**: add OBS to OS autostart AND wrap it in a supervisor (Task Scheduler / NSSM) that relaunches OBS if the process exits (§3).

### Quick-start profile (1080p60, single beefy PC)
> Browser Source 1920×1080 @ 60 FPS, HW accel ON → NVENC H.264, CBR 12,000 Kbps, keyframe 2 s, P5 / High Quality / Two-Pass Quarter-Res / PsychoVisual ON → AAC 160 Kbps 48 kHz stereo → crowd loop via Media Source at −14 LUFS with limiter → YouTube RTMPS persistent key, auto-start + unlimited reconnect.

---

## 2. `/broadcast` Page Requirements

A dedicated, chrome-free route rendered only for capture. Must fill the frame edge-to-edge with zero UI furniture.

### 2.1 Hard requirements

- **Exact 16:9, no letterboxing.** Root container fixed to the canvas size; design to `1920×1080` (scale up cleanly to 4K). Use `100vw × 100vh` with `aspect-ratio: 16 / 9` guard; assume the OBS source matches the canvas so no bars appear.
- **No scrollbars, no overflow.**
  ```css
  html, body { margin: 0; padding: 0; overflow: hidden; width: 100%; height: 100%; background: #000; }
  #broadcast-root { position: fixed; inset: 0; overflow: hidden; }
  ```
- **Hidden cursor** (a captured cursor looks unprofessional):
  ```css
  html, body, #broadcast-root, #broadcast-root * { cursor: none !important; }
  ```
- **Autoplay** (no user gesture in headless capture):
  - Video/WebAudio must be muted-capable or use `--autoplay-policy=no-user-gesture-required` (kiosk Chrome) — CEF Browser Source allows autoplay by default.
  - Prefer WebAudio started on first render; do not gate on click.
- **No app chrome.** No nav bar, header, footer, cookie banner, devtools, scrollbar gutters, focus rings, or text-selection highlight:
  ```css
  * { user-select: none; -webkit-tap-highlight-color: transparent; outline: none; }
  ```
- **No route transitions/redirects** that could flash a different layout. `/broadcast` is a leaf route with its own minimal layout (no shared site chrome).
- **Client-only 3D.** All Three.js/R3F in `'use client'`, loaded via `next/dynamic(() => import('./Scene'), { ssr: false })`. Never SSR the canvas.
- **CLS = 0.** Reserve exact pixel dimensions for every dynamic element (scores, names, logos). Broadcast graphics must never jump.
- **Screen Wake Lock** requested on mount + re-acquired on `visibilitychange` (best-effort; OS-level power settings are primary — §3.5).

### 2.2 Dedicated broadcast layout

- Put the route at `app/broadcast/page.tsx` with `app/broadcast/layout.tsx` that renders NONE of the marketing/site chrome — only `{children}` inside `#broadcast-root`.
- Set `export const dynamic = 'force-dynamic'` is NOT needed on the page (data lives on the client fetch path); keep the page a thin client shell.
- Add a `<meta name="viewport" content="width=1920, initial-scale=1">`-style fixed layout or rely on the fixed-size root; do not use responsive breakpoints that reflow at capture size.
- Serve `Cache-Control: no-store` on the `/broadcast` HTML document (§4) so a reload always fetches the newest bundle.

---

## 3. 24/7 Reliability Checklist (page + host)

**Principle: the screen is NEVER blank. Stale data beats no data. Every failure degrades to a branded fallback, then self-heals.**

### 3.1 Memory-growth mitigation (the #1 cause of a page dying after hours)

- **Three.js / R3F disposal** — never rely on GC:
  ```ts
  geometry.dispose(); material.dispose(); texture.dispose();
  renderer.dispose(); renderer.forceContextLoss();
  ```
  - Use a **single `<Canvas>` / single `WebGLRenderer`** for the whole app (browsers hard-cap ~16 live contexts, then silently drop the oldest).
  - `dpr={[1, 2]}` — NEVER uncapped (4K × devicePixelRatio 3 = GPU-memory death).
  - `gl={{ powerPreference: 'high-performance', antialias: true }}`.
  - `<Canvas frameloop="demand">` for static scenes; let R3F auto-dispose (`dispose={null}` only on shared/cached objects).
  - `THREE.Cache.clear()` periodically if you load textures dynamically (flags, crests, sponsor logos).
- **GSAP** — kill every tween/timeline in cleanup:
  ```ts
  useEffect(() => {
    const ctx = gsap.context(() => { /* animations */ }, scopeRef);
    return () => ctx.revert();            // kills tweens + reverts inline styles
  }, [deps]);
  gsap.ticker.remove(fn);                  // remove any ticker callbacks
  ```
  Never create tweens inside render or per-tick.
- **Framer Motion** — use a **fixed pool** of `motion` nodes for tickers/scoreline rotations; animate `key`-swapped content, never ever-growing lists.
- **React Query** — bound the cache:
  ```ts
  new QueryClient({ defaultOptions: { queries: {
    gcTime: 5 * 60_000, staleTime: 15_000,
    refetchOnWindowFocus: false,
    retry: 3, retryDelay: a => Math.min(1000 * 2 ** a, 30_000),
    structuralSharing: true,
  }}});
  ```
  Use **stable, low-cardinality query keys** — NEVER put timestamps/match-minute in keys (unbounded cache). `removeQueries`/`queryClient.clear()` for finished matches.
- **Zustand** — cap every appended array:
  ```ts
  addEvent: (e) => set(s => ({ events: [e, ...s.events].slice(0, 50) }))
  ```
  Never store full match history in memory. `subscribeWithSelector`, unsubscribe on unmount.
- **Timers/observers** — one owner per `setInterval`; clear in cleanup. Prefer a single global `requestAnimationFrame` scheduler over many intervals. `.disconnect()` all `ResizeObserver`/`IntersectionObserver`.
- **Images** — explicit `width/height`, bounded `next/image` set, `URL.revokeObjectURL()` any blob URLs.
- **Detached-DOM guard** — auto-scrolling tickers/logs: cap DOM nodes (keep last ~30 rows), remove old nodes; never `innerHTML +=` in a loop.
- **Measure it (dev-only HUD):** poll `performance.memory.usedJSHeapSize` (Chromium) every 30 s; watch `renderer.info.memory { geometries, textures }` and `renderer.info.render.calls` stay FLAT. Run a **12h soak test** (`chrome --enable-precise-memory-info`); any upward staircase = a leak → diff two heap snapshots 1h apart on "Detached" + "Objects".

### 3.2 Watchdog / auto-reload (layered — client self-heal first, external restart as backstop)

**A. Data-freshness heartbeat:**
```ts
let lastOk = Date.now();
export const beat = () => (lastOk = Date.now());   // call in React Query onSuccess + RAF loop
setInterval(() => { if (Date.now() - lastOk > 90_000) location.reload(); }, 15_000);
```
**B. Frame/render freeze detector (hung rAF / GPU stall):**
```ts
let lastFrame = performance.now();
function loop(t){ lastFrame = t; requestAnimationFrame(loop); }
requestAnimationFrame(loop);
setInterval(() => { if (performance.now() - lastFrame > 5000) location.reload(); }, 2000);
```
**C. WebGL context-loss recovery (WILL fire on long GPU sessions):**
```ts
canvas.addEventListener('webglcontextlost', e => e.preventDefault(), false);
canvas.addEventListener('webglcontextrestored', () => reinitScene(), false);
// R3F: if not restored within ~3s, location.reload(). Never leave a black canvas.
```
**D. Global error backstop:** `window.onerror` + `onunhandledrejection` → log + increment counter; if errors exceed N/min → reload.
**E. Scheduled clean-slate reload (defeats slow leaks):** reload once every 3–6 h, but ONLY in a safe window:
```ts
if (safeToReload && Date.now() - bootTime > 4 * 3600_000) location.reload(); // never mid-goal
```
**F. No-cache on reload:** `Cache-Control: no-store` on the `/broadcast` HTML + API responses. Do NOT ship a caching Service Worker that pins an old bundle.
**G. External watchdog (real backstop — JS can't recover a browser crash):** supervisor script (Node/PowerShell) monitors Next server + OBS/CEF PIDs; restarts any that die; hits a health endpoint every 30 s and force-refreshes via `obs-websocket` (`SetInputSettings`/refresh) or relaunches on failure.

### 3.3 Graceful data-error fallbacks (never a blank screen)

- **Last-known-good store:** persist every successful payload to Zustand + `localStorage`. On fetch failure, render last-known-good with a subtle `LIVE → RECONNECTING` chip — never an empty state.
- **React Query resilience:**
  ```ts
  useQuery({
    queryKey: ['live'],
    queryFn: () => fetch('/api/live').then(r => r.json()),
    refetchInterval: Number(process.env.NEXT_PUBLIC_POLL_INTERVAL_MS) || 15000,
    refetchIntervalInBackground: true,          // MANDATORY — OBS tab may be "hidden"
    placeholderData: (prev) => prev,            // keep previous data on refetch
    staleTime: 0,
    retry: Infinity, retryDelay: a => Math.min(1000 * 2 ** a, 30_000), // never give up
  });
  ```
- **Never throw on missing fields** — normalize every payload through a Zod schema with defaults:
  ```ts
  const Match = z.object({ home: z.string().default('—'), score: z.number().default(0) })
    .catch({ home: '—', away: '—', score: 0 });
  ```
- **Per-widget error boundaries** (scoreboard, ticker, standings, 3D scene each own one), so one bad widget degrades while the rest render:
  ```tsx
  <ErrorBoundary FallbackComponent={WidgetFallback} resetKeys={[dataVersion]} onReset={...}>
  ```
- **Next.js 15 boundaries:**
  - `app/global-error.tsx` — last-resort full-screen **branded STANDBY card** (must include its own `<html><body>`), auto-`reset()` on a timer, NEVER a stack trace:
    ```tsx
    'use client';
    export default function GlobalError({ reset }) {
      useEffect(() => { const t = setTimeout(reset, 5000); return () => clearTimeout(t); }, [reset]);
      return (<html><body><StandbyBroadcastCard/></body></html>);
    }
    ```
  - Per-segment `error.tsx` similarly auto-`reset()`s; pair with a fetch retry so the next attempt succeeds.
- **Data-provider redundancy:** primary + secondary live API; on primary failure/ratelimit → secondary → last-known-good. Circuit-breaker: after N consecutive failures, back off primary for M s.
- **Local clock keeps ticking:** derive match minute from a local monotonic clock seeded by the last server timestamp, so the on-screen clock advances even when polls drop.

### 3.4 Skeleton / fallback states (broadcast-grade)

- **No spinners, no "Loading…".** CSS-only shimmer skeletons that match final layout exactly (same glass panels, same dimensions). Fade skeleton → data via Framer Motion `AnimatePresence` (150–250 ms), never a layout shift.
- **Three tiers per widget:** `boot` (neon shimmer + gold accent lines) → `live` (real data) → `reconnecting` (live data dimmed 10–15% + pulsing "RECONNECTING" chip). Never blank.
- **Suspense** with skeleton fallbacks: `<Suspense fallback={<ScoreboardSkeleton/>}>`, with the `ErrorBoundary` OUTSIDE the `Suspense`.
- **Preloaded branded STANDBY scene** for genuine dead air (no match/data): self-contained loop — animated logo, ambient 3D, "COVERAGE RESUMES SHORTLY". 24/7 dead air still looks intentional.
- Skeletons must be **render-cheap** (CSS `@keyframes` gradient sweep, no JS timers) so a fallback can't itself leak or stall.

### 3.5 Windows host tips (the OBS capture box)

**Disable sleep / screensaver / display-off (OS-level, primary):**
```bat
powercfg /change standby-timeout-ac 0
powercfg /change monitor-timeout-ac 0
powercfg /change disk-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
```
- Disable screensaver: `HKCU\Control Panel\Desktop` → `ScreenSaveActive=0`, `ScreenSaverIsSecure=0`, `ScreenSaveTimeOut=0`.
- Disable machine inactivity lock / dynamic lock (Group Policy). Set **auto-login** (`netplwiz` or Sysinternals Autologon) so a reboot returns straight to the desktop with OBS.
- Pause/defer **Windows Update** auto-restart during broadcast; set Active Hours to full day on the dedicated box.
- **Screen Wake Lock API** in-page is best-effort only (a hidden/captured tab releases the lock) — do NOT rely on it. OS `powercfg` settings are primary.

**Autostart on boot (ordered, resilient) — Task Scheduler (preferred over Startup folder):**
- Task: "At log on", "Run whether user is logged on", **"Restart the task if it fails" every 1 min, unlimited restarts**, "Run with highest privileges".
- **Launch order:** (1) start Next.js prod server (`next start`) → wait for health (`curl http://localhost:3000/api/health` until 200); (2) launch OBS with auto-start streaming. (If pointing at Vercel, skip step 1 — OBS Browser Source loads the remote URL directly.)
- **If using kiosk Chrome + Window Capture instead of Browser Source**, these three flags are ESSENTIAL (else Chrome throttles rAF/timers to ~1 FPS when unfocused/occluded):
  ```
  chrome.exe --kiosk --app=https://live.yourdomain.tv/broadcast
    --start-fullscreen --noerrdialogs --disable-infobars
    --disable-session-crashed-bubble --disable-features=Translate
    --autoplay-policy=no-user-gesture-required
    --enable-gpu-rasterization --ignore-gpu-blocklist
    --user-data-dir=C:\obskiosk\profile
    --disable-background-timer-throttling
    --disable-backgrounding-occluded-windows
    --disable-renderer-backgrounding
  ```
  (Browser Source avoids this entirely — CEF renders offscreen at a fixed FPS with no backgrounding throttle. Prefer it.)
- **Supervisor script** (Task Scheduler job): monitors Next server + OBS PIDs, restarts any that die, hits the health endpoint every 30 s and relaunches/refreshes on failure. This is §3.2-G.

### Minimal go-live checklist
- [ ] Single `<Canvas>`, `dpr={[1,2]}`, explicit dispose + context-lost/restored handlers.
- [ ] `gsap.context().revert()` everywhere; all intervals/observers cleared.
- [ ] React Query: capped `gcTime`, stable keys, `placeholderData: prev`, infinite capped-backoff retry, `refetchIntervalInBackground: true`.
- [ ] Zustand arrays `.slice()`-capped; last-known-good persisted to `localStorage`.
- [ ] Zod `.catch()` defaults on every payload; per-widget error boundaries with auto-`reset`; `global-error.tsx` STANDBY card with timed reset.
- [ ] Heartbeat + rAF-freeze + context-loss watchdogs → `location.reload()`; scheduled clean reload every 3–6 h in a safe window.
- [ ] CSS-only shimmer skeletons matching final layout; branded STANDBY loop for dead air.
- [ ] `/broadcast`: 16:9, no scrollbars, cursor hidden, autoplay, no chrome, `Cache-Control: no-store`.
- [ ] `powercfg` timeouts 0, screensaver off, auto-login, Task Scheduler autostart with auto-restart, health-gated launch order.
- [ ] OBS Browser Source (HW accel ON), or kiosk Chrome with all three anti-backgrounding flags.
- [ ] Dev-only memory HUD; 12h soak test passed before go-live.

---

## 4. Vercel Deployment — Next.js 15 + Heavy Client 3D

### 4.0 Architecture decision (do this first)
For a 24/7 OBS-captured stream, **the browser is the render loop, not Vercel.** Vercel only serves the initial HTML/JS bundle + acts as a data proxy/cache. The R3F/Three.js/GSAP loop runs 100% client-side in the OBS browser source. Therefore:
- **No SSR of 3D** — all Three.js in `'use client'`, loaded via `next/dynamic({ ssr: false })`.
- Vercel function limits, cold starts, and timeouts are **irrelevant to the 60 FPS loop** — they only affect data fetches.
- The stream stays up even if a Vercel function errors, as long as the client already loaded.

### 4.1 `next.config.ts`
```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: false,            // StrictMode double-invokes effects → double R3F init / GSAP timelines. Disable.
  transpilePackages: ['three'],      // consistent three build + tree-shaking
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion'], // barrel-file import cost
  },
  images: {
    remotePatterns: [                 // team crests / player photos from provider CDNs
      { protocol: 'https', hostname: 'media.api-sports.io' },
      { protocol: 'https', hostname: '**.football-data.org' },
    ],
  },
  async headers() {
    return [
      { source: '/broadcast', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
      { source: '/api/(.*)',  headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
  // Do NOT set output:'export' (kills API routes) or output:'standalone' (self-host only; Vercel ignores).
};
export default nextConfig;
```

### 4.2 `vercel.json`
```json
{
  "framework": "nextjs",
  "regions": ["syd1"],
  "functions": { "app/api/**/*.ts": { "maxDuration": 30, "memory": 1024 } }
}
```
- Pin **`regions`** to one region near BOTH the data provider and the OBS box. `syd1` for an AU streaming box (`iad1` = US-East default).
- **Fluid Compute is on by default** — leave it on; it cuts cold starts, which matters for repeated polling fetches.
- `maxDuration: 30` is plenty for a data proxy.

### 4.3 Environment variables

Set in **Dashboard → Project → Settings → Environment Variables** (or `vercel env add`). Scope each to Production / Preview / Development. **After changing any `NEXT_PUBLIC_*` var you must redeploy** (baked at build).

| Name | Scope | Notes |
|---|---|---|
| `FOOTBALL_API_KEY` | Server only | Primary provider key. **No `NEXT_PUBLIC_` prefix** — read only inside `app/api/**`. |
| `API_SPORTS_KEY` | Server only | api-sports.io key (if separate from primary). |
| `RAPIDAPI_KEY` | Server only | Secondary/fallback provider (RapidAPI-hosted). |
| `FOOTBALL_DATA_ORG_TOKEN` | Server only | football-data.org fallback token. |
| `REVALIDATE_SECRET` | Server only | Bearer token for the on-demand revalidation webhook. |
| `NEXT_PUBLIC_POLL_INTERVAL_MS` | Client | e.g. `15000`. Safe to expose. |
| `NEXT_PUBLIC_SITE_URL` | Both | Canonical URL for absolute fetches, e.g. `https://live.yourdomain.tv`. |

**Rules:**
- Anything a viewer's browser must not see → **server-only**, proxied through `/api/*`. OBS loads the page in a real Chromium; `NEXT_PUBLIC_*` vars ship in the JS bundle and are visible.
- Local dev: `.env.local` (gitignored). Pull with `vercel env pull .env.local`.

### 4.4 Data flow — two-tier caching (protects against provider rate limits 24/7)

**Vercel caches the upstream API; the client polls Vercel.**

**Caching proxy — `app/api/live/route.ts`:**
```ts
export const runtime = 'nodejs';         // NOT edge — want Fluid + full Node
export const dynamic = 'force-dynamic';

export async function GET() {
  const res = await fetch('https://v3.football.api-sports.io/fixtures?live=all', {
    headers: { 'x-apisports-key': process.env.FOOTBALL_API_KEY! },
    next: { revalidate: 10, tags: ['live'] }, // MANY client polls → 1 upstream hit / 10s
  });
  const data = await res.json();
  return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
```
- **Next.js 15 does NOT cache fetch by default** (opposite of v14) — you MUST add `next: { revalidate }` to collapse client polls into one upstream call, or you'll blow the provider quota running forever.
- `Cache-Control: no-store` on the response → the OBS browser never serves stale from its own HTTP cache.
- Never use page-level `export const revalidate` for live data — keep live data on the client fetch path.

**On-demand revalidation (instant score push from a webhook) — `app/api/revalidate/route.ts`:**
```ts
import { revalidateTag } from 'next/cache';
export async function POST(req: Request) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.REVALIDATE_SECRET}`)
    return new Response('Unauthorized', { status: 401 });
  revalidateTag('live');
  return Response.json({ revalidated: true });
}
```
`revalidateTag`/`revalidatePath` are unmetered/free — call as often as needed.

**Health endpoint — `app/api/health/route.ts`:** return `200 {ok:true}` for the launch-order gate and external uptime monitor.

### 4.5 Runtime & assets
- **Runtime `nodejs`, not `edge`** — Fluid Compute (warm instances, concurrency) only applies to Node/Python; a proxy hit every few seconds stays warm → near-zero cold starts.
- **3D assets (GLTF/DRACO/HDR/textures):** put in `/public` (Vercel Edge CDN, immutable-cached). Use DRACO/Meshopt compression to shrink first-paint (fast OBS reload). Preload critical assets.
- **Fonts:** self-host via `next/font/local` — no external font fetch (reliability + no third-party calls).
- **Bundle:** code-split the 3D scene; show a lightweight loader while the R3F canvas hydrates so the stream never shows a blank frame on reload.

### 4.6 Deploy steps
```bash
npm i -g vercel
vercel login
vercel link                          # link local dir to a Vercel project
vercel env add FOOTBALL_API_KEY production
# ...add remaining env vars (see §4.3)...
vercel --prod                        # first production deploy
```
Then connect the Git repo (Dashboard → Import Git Repository) so every push to `main` auto-deploys. Assign a **custom domain** (`live.yourdomain.tv`) — the domain always aliases to the latest production deployment, so a redeploy updates graphics **without touching OBS**.

### 4.7 Pointing the 24/7 stream at the deployed URL
1. **OBS Browser Source URL = the stable custom domain** (`https://live.yourdomain.tv/broadcast`) — never the deployment-hash URL (those rotate every deploy).
2. Browser Source resolution = canvas res (1920×1080 / 3840×2160), FPS = 60; match OBS canvas + output.
3. **Zero-downtime redeploys:** Vercel does atomic deploys (domain flips instantly). An already-loaded OBS source keeps running the OLD bundle until refreshed — to pick up new code, refresh the source (scheduled break, or the client watchdog reload). To avoid a mid-stream flash, redeploy during a scheduled break.
4. **Auto-recovery:** client watchdog (§3.2) reloads on fetch-fail-N / WebGL-context-loss — self-heals without touching OBS.
5. **Keep-alive:** Browser Source → UNCHECK "Shutdown source when not visible" + "Refresh browser when scene becomes active".
6. **Monitoring:** external uptime monitor hits `/api/health` and `/api/live` every 60 s to page you on provider/upstream outages.

### Key gotchas
- Next.js 15 does **not** cache fetch by default → add `next:{revalidate}` or you'll blow the provider quota 24/7.
- Provider keys are **server-only**; never `NEXT_PUBLIC_`. Proxy everything through `/api/*`.
- `refetchIntervalInBackground: true` + OBS "keep source active" — or the graphics freeze when unfocused.
- Point OBS at the **custom domain**, not the deployment-hash URL.
- `runtime: 'nodejs'` (Fluid warm starts), not `edge`.
- Client-side WebGL-context-loss watchdog → `location.reload()` for unattended self-healing.
