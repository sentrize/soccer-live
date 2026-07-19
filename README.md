# ⚽ Football World Cup Live

A world-class, fully automated **Football World Cup Live TV** platform built for continuous **24/7 YouTube livestreaming**. Not a website — a broadcast: cinematic 3D stadium, live match statistics, animated scene rotation, and broadcast-quality graphics inspired by FIFA, UEFA Champions League, ESPN FC, Sky Sports and Apple/Bloomberg motion design.

Everything runs autonomously from a simulated (or real) live World Cup 2026 data feed and rotates through ~15 scenes every ~30 seconds, so the stream stays engaging even when no match is being played.

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Framer Motion · React Three Fiber / Three.js · GSAP · Zustand · TanStack Query · Lucide.

## Quick start

```bash
npm install          # already done in this repo
npm run dev          # http://localhost:3000  (dashboard)  ·  /broadcast (OBS kiosk)
npm run build && npm run start   # production
```

No API key is required — the app ships with a realistic, deterministic **simulated** World Cup feed.

### Live data (Football-Data.org — free)

`.env.local` is preconfigured for Football-Data.org. To go live:

1. Get a free token at https://www.football-data.org/client/register
2. Put it in `.env.local`: `FOOTBALL_DATA_TOKEN=your_token`
3. Rebuild + start: `npm run build && npm run start` (the `NEXT_PUBLIC_*` provider flag is baked at build time).

How it works: a server route `/api/snapshot` fetches the real feed (token stays server-side) and the client polls it; a 15s server cache respects the free tier's 10 req/min limit. **If the token is missing or the World Cup feed is unavailable, it automatically falls back to the simulation** so the stream never goes dark.

Free-tier scope: real **fixtures, scores, standings, top scorers**. It does **not** include live minute, possession/shots/xG, or lineups — those panels stay sparse on real data. For full live richness use API-Football or Sportmonks (set `NEXT_PUBLIC_DATA_PROVIDER` + the matching key); all three are implemented behind one `DataProvider` interface. Set `NEXT_PUBLIC_DATA_PROVIDER=simulation` to force the always-rich simulated feed.

## Routes

| Route | Purpose |
|---|---|
| `/` | Main dashboard (operator preview of the broadcast) |
| `/broadcast` | Fullscreen chrome-less kiosk — **the OBS capture target** |
| `/team/[id]` | Team profile |
| `/match/[id]` | Match detail |

## Streaming to YouTube (OBS)

Point OBS at `http://localhost:3000/broadcast` (Browser Source, 1920×1080 or 3840×2160) and stream to YouTube. Full encoder/bitrate/reliability guidance is in [`docs/specs/STREAMING_OPS.md`](docs/specs/STREAMING_OPS.md). Operator keys on `/broadcast`: `Space` pause, `→` next scene, `P` pin, `1–9` jump to a scene.

## Architecture

- **Data layer** (`src/lib/data`, `src/lib/sim`) — provider-agnostic domain model; a deterministic simulation engine produces a live `TournamentSnapshot` pushed into React Query.
- **Scene director** (`src/lib/store`) — a Zustand state machine that weights scene selection toward live action, interrupts for goals, and drives the 3D camera.
- **3D stadium** (`src/components/three`) — one persistent R3F `<Canvas>`; scenes swap camera/content.
- **HUD** (`src/components/ui`, `src/components/broadcast`, `src/components/scenes`) — layered 2D broadcast graphics on a fixed 1920×1080 stage scaled to any output.

Design/architecture/data/animation/3D/streaming specs live in [`docs/specs/`](docs/specs/) (produced by a 30-agent research pass; see `docs/PURPOSE.txt` for the original brief).
