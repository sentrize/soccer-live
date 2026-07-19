# BUILD_CONTRACTS.md — shared contracts for all build agents

This is the single source of truth every build agent MUST follow so the codebase stays coherent. Read this + your assigned spec before writing code.

## Project conventions

- **Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS v4** (CSS `@theme` in `src/app/globals.css` — there is NO `tailwind.config.ts`).
- Path alias: `@/*` → `src/*`.
- Any component using hooks/state/events/DOM/three/framer/gsap MUST start with `"use client";`.
- Merge classes with `cn` from `@/lib/utils`.
- Use `lucide-react` for icons (named imports).
- NEVER fetch data inside presentational components — data arrives as props. Data hooks live only in `@/lib/data`.
- 24/7 discipline: clean up every timer/listener/RAF/subscription; bounded arrays; no per-frame React re-renders for high-frequency values.

## Domain types — `@/lib/types`

The UI-facing contract. Key types: `Team`, `Player`, `Venue`, `Match` (with `status: MatchStatus`, `minute`, `score: {home,away,...}`, `events`, `stats?: {home,away}`, `momentum?`, `justScored?`), `Score`, `MatchEvent`, `TeamMatchStats`, `StandingRow`, `GroupTable`, `ScorerLeader`, `AssistLeader`, `GoalkeeperLeader`, `PlayerRatingLeader`, `RankingRow`, `BracketMatch`, `Bracket`, `NewsItem`, `StadiumWeather`, `Tournament`, `TournamentSnapshot`. IDs are `string`. Read the file for exact fields — do not invent fields.

`Team.flag` and `Team.logo` are URL strings (flagcdn/media). `Team.code` is the 3-letter FIFA code. `Team.primaryColor`/`secondaryColor` are hex strings.

## Provider interface — `@/lib/data/provider`

`DataProvider` with `getSnapshot()` etc. `ProviderKind`. The simulation implements this and produces `TournamentSnapshot`.

## Store — `@/lib/store`

```ts
import { useStore, resolveCamera } from "@/lib/store";
import { SCENES, SCENE_BY_ID, CAMERA_PRESETS, type SceneId, type FeedSummary } from "@/lib/store/scenes";
import { startDirectorLoop, wireDirector } from "@/lib/store/loop";
```
- `useStore(s => s.current)` → active `SceneId`. `s.phase`, `s.transitionProgress`, `s.previous`, `s.goal` (celebration payload | null), `s.reducedMotion`, `s.quality`, `s.feed`.
- Actions: `s.setFeed(feed)`, `s.showGoal(payload)`, `s.clearGoal()`, `s.forceScene(id, now)`, `s.goNext(now)`.
- Selector discipline (Zustand v5): atomic primitive selectors, or group with `useShallow`. Never return fresh objects without `useShallow`.
- In `useFrame`/RAF read `useStore.getState()` (non-reactive) — never subscribe for per-frame values.

## Event bus — `@/lib/events`

```ts
import { eventBus } from "@/lib/events";
eventBus.onType("GOAL", (e) => {...});   // e: {matchId, team:"home"|"away", match, event?, priority}
// types: GOAL, RED_CARD, KICKOFF, FULLTIME, SCENE_CHANGE {sceneId, cameraPreset}, MOMENTUM
```

## Design system — global CSS classes (from `globals.css`)

Glass: `.glass`, `.glass-heavy`, `.glass-chip`, `.glass-neon`. Text: `.tabular` (ALWAYS on changing numbers), `.text-scrim`, `.neon-blue`, `.neon-gold`, `.neon-green`. Effects: `.rim-spin`, `.live-dot`, `.kiosk`.

Tailwind tokens (use freely): colors `bg-base bg-surface bg-elevated bg-void bg-panel`, `text-ink text-ink-soft text-ink-mute text-ink-faint`, `blue-core blue-electric purple-core purple-neon gold gold-glow live danger silver card-yellow` (as `text-*`/`bg-*`/`border-*`). Fonts: `font-display` (Oswald), `font-condensed` (Barlow), `font-ui` (Inter), `font-stat` (Saira, for numbers), `font-hud` (Rajdhani). Text sizes: `text-score-hero text-score text-display-1 text-display-2 text-stat-lg text-clock text-h1 text-h2 text-h3 text-stat text-body-lg text-body text-ticker text-label text-caption`. Shadows: `shadow-e1..e5 shadow-glow-blue shadow-glow-gold shadow-glow-green shadow-glow-red shadow-glow-purple shadow-gold-bar shadow-glass`. Radius: `rounded-chip rounded-card rounded-panel rounded-modal`. Spacing: `p-md gap-lg` etc (`xs sm md lg xl 2xl 3xl safe-x safe-y as-x as-y`). Animations: `animate-live-pulse animate-ticker animate-rim-spin animate-mesh-drift animate-float-slow`. Gradients via arbitrary bg: `bg-[image:var(--grad-brand)]`, `--grad-gold`, `--grad-electric`, `--grad-live`, `--grad-danger`, `--glow-hero`, `--bg-mesh`, `--vignette`.

The whole UI is authored inside a fixed **1920×1080** stage (StageScaler handles scaling). Use px-based sizing that fits 1920×1080. Keep readable text ≥ 24px. Respect title-safe insets (96px x / 54px y).

## UI ATOM signatures (implemented by the atoms agent; consumed everywhere)

All in `src/components/ui/`, each a named export. Client components.

```ts
GlassPanel({ variant?: "glass"|"heavy"|"chip"|"neon", glow?: "blue"|"gold"|"green"|"none", className?, children, style? })
Kicker({ children, color?: "gold"|"blue"|"live"|"mute"|"silver", className? })       // uppercase label
SectionTitle({ title, kicker?, icon?: LucideIcon, accent?: "gold"|"blue", className? })
LiveBadge({ minute?: number|string, className? })                                     // pulsing LIVE + minute
Flag({ team: Team, size?: number, rounded?: boolean, className? })                    // <img> from team.flag
TeamCrest({ team: Team, size?: number, className? })                                  // team.logo with fallback
TeamName({ team: Team, variant?: "full"|"short"|"code", className? })
PossessionBar({ home: number, away: number, homeTeam?: Team, awayTeam?: Team, className? })
StatBar({ label: string, home: number, away: number, unit?: string, max?: number, invert?: boolean })
RadialGauge({ value: number, max?: number, label?: string, unit?: string, size?: number, color?: string })
MomentumGraph({ points: {minute:number,value:number}[], homeColor?: string, awayColor?: string, className? })
AnimatedNumber({ value: number, decimals?: number, duration?: number, className? })   // spring count-up, .tabular
DeltaArrow({ dir: "up"|"down"|"same" })
TiltCard({ children, className?, intensity?: number })
StaggerReveal({ children, stagger?: number, className? })  +  StaggerItem({ children, className? })
FormDots({ form: ("W"|"D"|"L")[], className? })
QualBadge({ status: "QUALIFIED"|"ADVANCING"|"PLAYOFF"|"ELIMINATED"|"NONE" })
CountdownClock({ target: string /*ISO*/, label?, className? })                        // live ticking countdown
WorldClock({ timezone?: string, label?, className? })                                 // live ticking clock
Sparkline({ data: number[], color?: string, className? })
```

If you are NOT the atoms agent, assume these exist and import from `@/components/ui/<Name>`. Do not redefine them.
