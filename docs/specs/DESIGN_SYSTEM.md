# DESIGN_SYSTEM.md — Football World Cup Live (Broadcast TV Web Platform)

Single source of truth for the 24/7 auto-updating, OBS-captured, YouTube-livestreamed "World Cup Live" platform.
Stack: Next.js 15 (App Router) · TypeScript · Tailwind CSS · Framer Motion · React Three Fiber/Three.js · GSAP · Zustand · React Query · Lucide.

**Golden rules (make-or-break for on-air feel):**
1. Everything animates in and out — nothing hard-cuts except behind a covered transition frame.
2. Enter fast, settle slow (expo-out); exits are quicker than entrances.
3. Reveal by clip/mask + directional slide, not opacity alone.
4. Tabular numerals + fixed column widths everywhere numbers change.
5. One shared token set (color/easing/duration) across all components = cohesion.
6. Author everything in a fixed **1920×1080** canvas; a single `scale()` transform maps to 1080p/4K.
7. Never place readable text outside the **90% title-safe** area. Min on-air text = **24px @1080p**.

---

## 1. COLOR TOKENS

Canonical dark-futuristic palette: blue→purple brand core, trophy gold accent, cyan-blue neon data highlight, broadcast-safe semantics. All values compression-tested for OBS x264 + YouTube VP9 (no pure #000/#FFF adjacency, saturation clamped <95%).

### 1.1 Grounds (blue-biased neutrals — never pure grey)
| Token | Hex | CSS var | Use |
|---|---|---|---|
| Void | `#05060D` | `--bg-void` | Deepest canvas / OBS letterbox / blackest black |
| Base | `#0A0E1A` | `--bg-base` | Main app background |
| Surface | `#111629` | `--bg-surface` | Panels / rails |
| Elevated | `#1A2138` | `--bg-elevated` | Cards, modals |
| Overlay | `#232B45` | `--bg-overlay` | Hover / active surface |
| Panel-glass base | `#0B1120` | `--panel` | Base fill under glass panels |

### 1.2 Brand primaries
| Token | Hex | CSS var | Use |
|---|---|---|---|
| Blue deep | `#0B1E5B` | `--blue-deep` | Deep royal base / gradient stop |
| Blue core | `#1E4BD8` | `--blue-core` | Primary brand blue |
| Blue bright | `#3B82F6` | `--blue-bright` | Interactive blue |
| Blue electric | `#38BDF8` | `--blue-electric` | Neon cyan-blue highlight / data accent |
| Purple deep | `#2E1065` | `--purple-deep` | Royal purple base / gradient stop |
| Purple core | `#7C3AED` | `--purple-core` | Primary purple |
| Purple bright | `#A855F7` | `--purple-bright` | Vivid purple |
| Purple neon | `#C084FC` | `--purple-neon` | Purple glow highlight |

### 1.3 Accents
| Token | Hex | CSS var | Use |
|---|---|---|---|
| Gold | `#FFC933` | `--gold` | Champion / featured / hero scores / trophy |
| Gold deep | `#E0A017` | `--gold-deep` | Gold gradient shadow stop |
| Gold glow | `#FFDE7A` | `--gold-glow` | Gold highlight / rim |
| Green | `#22E07A` | `--green` | LIVE / win / goal / positive |
| Green deep | `#0F9E52` | `--green-deep` | Green gradient stop |
| Red | `#FF3B4E` | `--red` | Loss / card / urgent / REC |
| Red deep | `#C81E30` | `--red-deep` | Red gradient stop |
| Silver | `#C7CEDB` | `--silver` | Runner-up / metallic trim |
| Silver glow | `#EAEFF7` | `--silver-glow` | Silver highlight |
| Yellow card | `#FFCB2E` | `--card-yellow` | Yellow card graphics |

### 1.4 Text (blue-tinted whites — avoid pure #FFF for large fills)
| Token | Hex / rgba | CSS var | Contrast on `--bg-base` | Use |
|---|---|---|---|---|
| Pure | `#FFFFFF` | `--ink` | ~17:1 | Large scores ONLY |
| Soft | `#E8ECF5` | `--ink-soft` | ~15:1 | Default body/text |
| Mute | `#A9B2C9` | `--ink-mute` | ~8.5:1 | Secondary text |
| Faint | `#6B7593` | `--ink-faint` | ~4.5:1 | Non-essential labels only |

### 1.5 Strokes
| Token | Value | CSS var |
|---|---|---|
| Stroke | `rgba(255,255,255,0.10)` | `--stroke` |
| Stroke hi | `rgba(255,255,255,0.22)` | `--stroke-hi` |
| Stroke top-light | `rgba(255,255,255,0.18)` | `--stroke-top` |

### 1.6 Semantic aliases (keep separate from brand)
```css
--live: var(--green);   --win: var(--green);   --loss: var(--red);
--draw: var(--ink-mute);  --warn: var(--gold);   --rec: var(--red);
```

### 1.7 :root block (paste into `globals.css`)
```css
:root{
  --bg-void:#05060D; --bg-base:#0A0E1A; --bg-surface:#111629; --bg-elevated:#1A2138; --bg-overlay:#232B45; --panel:#0B1120;
  --blue-deep:#0B1E5B; --blue-core:#1E4BD8; --blue-bright:#3B82F6; --blue-electric:#38BDF8;
  --purple-deep:#2E1065; --purple-core:#7C3AED; --purple-bright:#A855F7; --purple-neon:#C084FC;
  --gold:#FFC933; --gold-deep:#E0A017; --gold-glow:#FFDE7A;
  --green:#22E07A; --green-deep:#0F9E52; --red:#FF3B4E; --red-deep:#C81E30;
  --silver:#C7CEDB; --silver-glow:#EAEFF7; --card-yellow:#FFCB2E;
  --ink:#FFFFFF; --ink-soft:#E8ECF5; --ink-mute:#A9B2C9; --ink-faint:#6B7593;
  --stroke:rgba(255,255,255,0.10); --stroke-hi:rgba(255,255,255,0.22); --stroke-top:rgba(255,255,255,0.18);
  --live:var(--green); --win:var(--green); --loss:var(--red); --draw:var(--ink-mute); --warn:var(--gold); --rec:var(--red);
}
```

---

## 2. GRADIENT TOKENS (full CSS strings)

### 2.1 Linear — hero / bars / fills
```css
--grad-brand:      linear-gradient(135deg, #1E4BD8 0%, #7C3AED 100%);
--grad-brand-tri:  linear-gradient(120deg, #0B1E5B 0%, #1E4BD8 45%, #7C3AED 100%);
--grad-electric:   linear-gradient(90deg, #38BDF8 0%, #7C3AED 100%);
--grad-gold:       linear-gradient(135deg, #FFDE7A 0%, #FFC933 45%, #E0A017 100%);
--grad-live:       linear-gradient(90deg, #22E07A 0%, #0F9E52 100%);
--grad-danger:     linear-gradient(135deg, #FF3B4E 0%, #C81E30 100%);
--grad-silver:     linear-gradient(135deg, #EAEFF7 0%, #C7CEDB 40%, #8A93A8 100%);
/* team-side washes for VS/compare screens (edge→center fade) */
--grad-home-wash:  linear-gradient(90deg, rgba(30,75,216,0.35) 0%, transparent 70%);
--grad-away-wash:  linear-gradient(270deg, rgba(124,58,237,0.35) 0%, transparent 70%);
```

### 2.2 Radial — ambient stage glow / spotlights / vignette
```css
--glow-hero:  radial-gradient(ellipse 80% 60% at 50% 0%, rgba(124,58,237,0.35) 0%, rgba(30,75,216,0.18) 40%, transparent 75%);
--glow-blue:  radial-gradient(circle at 50% 50%, rgba(56,189,248,0.25) 0%, transparent 70%);
--glow-gold:  radial-gradient(circle at 50% 50%, rgba(255,201,51,0.30) 0%, transparent 70%);
--vignette:   radial-gradient(ellipse 120% 120% at 50% 45%, transparent 55%, rgba(5,6,13,0.75) 100%);
```

### 2.3 Conic — rotating neon rim (score card / trophy badge)
```css
--grad-conic: conic-gradient(from var(--angle,0deg), #38BDF8, #7C3AED, #FFC933, #38BDF8);
/* animate via @property --angle (see keyframes §9) for a rotating border */
```

### 2.4 Mesh — always-on 24/7 ambient background (layer on --bg-base)
```css
--bg-mesh:
  radial-gradient(at 15% 20%, rgba(30,75,216,0.20) 0px, transparent 50%),
  radial-gradient(at 85% 15%, rgba(124,58,237,0.18) 0px, transparent 50%),
  radial-gradient(at 50% 90%, rgba(56,189,248,0.10) 0px, transparent 50%),
  #0A0E1A;
```

---

## 3. SHADOW / GLOW / ELEVATION TOKENS

### 3.1 Elevation scale (surface + shadow + top-light)
| Level | Use | Surface | Shadow token |
|---|---|---|---|
| e0 | App bg | `--bg-base` | none |
| e1 | Panels / rails | `--bg-surface` | `--elev-1` |
| e2 | Cards | `--bg-elevated` | `--elev-2` |
| e3 | Popovers / dropdowns | `#1F273F` | `--elev-3` |
| e4 | Modals / lower-thirds | `--bg-overlay` | `--elev-4` |
| e5 | Toasts / goal alerts | glass-heavy + accent glow | `--elev-5` |

```css
--elev-1: 0 2px 8px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.06);
--elev-2: 0 8px 24px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08);
--elev-3: 0 16px 40px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.10);
--elev-4: 0 24px 64px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.10);
--elev-5: 0 32px 80px rgba(0,0,0,0.70), inset 0 1px 0 rgba(255,255,255,0.12);
```
Rule: accent glow only at e5 (attention states) — never on base cards.

### 3.2 Neon glow box-shadows (tight core + wide bloom, 2–3 stops)
```css
--glow-blue-sm: 0 0 8px rgba(56,189,248,0.6), 0 0 20px rgba(56,189,248,0.35);
--glow-blue-lg: 0 0 12px rgba(56,189,248,0.8), 0 0 32px rgba(56,189,248,0.5), 0 0 64px rgba(30,75,216,0.35);
--glow-purple:  0 0 12px rgba(168,85,247,0.7), 0 0 36px rgba(124,58,237,0.45), 0 0 72px rgba(124,58,237,0.25);
--glow-gold:    0 0 10px rgba(255,201,51,0.75), 0 0 28px rgba(255,201,51,0.45), 0 0 60px rgba(224,160,23,0.30);
--glow-green:   0 0 10px rgba(34,224,122,0.8), 0 0 26px rgba(34,224,122,0.45);
--glow-red:     0 0 10px rgba(255,59,78,0.8), 0 0 26px rgba(255,59,78,0.45);
```

### 3.3 Neon text shadows (headlines/scores — use text-shadow, not box-shadow)
```css
--text-neon-blue: 0 0 6px rgba(56,189,248,0.9), 0 0 18px rgba(56,189,248,0.55);
--text-neon-gold: 0 0 6px rgba(255,201,51,0.9), 0 0 20px rgba(255,201,51,0.5);
--text-scrim:     0 2px 8px rgba(0,0,0,0.6);   /* legibility over video/glass */
```
Gold accent bar glow (left edge of team/hero rows): `box-shadow: 0 0 12px rgba(255,201,51,0.7);`

---

## 4. GLASSMORPHISM RECIPES

Always include `-webkit-backdrop-filter`. Add a `rgba(5,6,13,0.55)` scrim under any glass placed over bright video so blur alone isn't the only legibility mechanism. Minimum glowing-border/underline stroke = **3px** (1px vanishes after VP9 downscale).

### 4.1 Standard panel (scoreboard, stat cards)
```css
.glass{
  background: rgba(26,33,56,0.55);                 /* --bg-elevated @55% */
  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);
  border: 1px solid rgba(255,255,255,0.10);
  border-top: 1px solid rgba(255,255,255,0.18);    /* fake top light */
  box-shadow: 0 8px 32px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08);
  border-radius: 16px;
}
```

### 4.2 Heavy glass (modals / lower-thirds / full-screen panels)
```css
.glass-heavy{
  background: rgba(17,22,41,0.72);
  backdrop-filter: blur(32px) saturate(180%);
  -webkit-backdrop-filter: blur(32px) saturate(180%);
  border: 1px solid rgba(168,178,201,0.14);
  box-shadow: 0 16px 48px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.10);
  border-radius: 20px;
}
```

### 4.3 Light glass (chips, tags, ticker items, clock module)
```css
.glass-chip{
  background: rgba(255,255,255,0.06);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255,255,255,0.12);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.10);
  border-radius: 999px;
}
```

### 4.4 Gradient-border glass (premium/featured card — masked pseudo-element)
```css
.glass-neon{ position:relative; background:rgba(17,22,41,0.6);
  backdrop-filter:blur(24px) saturate(170%); -webkit-backdrop-filter:blur(24px) saturate(170%); border-radius:18px; }
.glass-neon::before{ content:""; position:absolute; inset:0; padding:1.5px; border-radius:inherit;
  background: linear-gradient(135deg,#38BDF8,#7C3AED,#FFC933);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor; mask-composite: exclude; pointer-events:none; }
```

---

## 5. TYPOGRAPHY

Three roles: **Condensed Display** (scores/titles), **Neutral Sans** (UI/body), **Tabular Numerals** (stats/clocks). Never more than 3 families on screen at once (Rajdhani is an accent, not a 4th workhorse).

### 5.1 Families & next/font setup (`app/fonts.ts`)
```ts
import { Oswald, Barlow_Condensed, Inter, Saira_SemiCondensed, Rajdhani } from 'next/font/google';

export const oswald = Oswald({ subsets:['latin'], display:'block', preload:true,
  variable:'--font-display', weight:'variable' });                 // 200–700 axis — scores/hero/titles
export const barlow = Barlow_Condensed({ subsets:['latin'], display:'block', preload:true,
  variable:'--font-condensed', weight:['500','600','700'] });      // team names, labels, ticker
export const inter = Inter({ subsets:['latin'], display:'block', preload:true,
  variable:'--font-ui', weight:'variable' });                      // UI/body workhorse
export const saira = Saira_SemiCondensed({ subsets:['latin'], display:'block', preload:false,
  variable:'--font-stat', weight:['500','600','700'] });           // scores/clock/stat numerals (true tnum)
export const rajdhani = Rajdhani({ subsets:['latin'], display:'block', preload:false,
  variable:'--font-hud', weight:['600','700'] });                  // HUD accent (xG, win-prob) — sparingly
```
- Use `display:'block'` (not `'swap'`) on the fixed broadcast canvas — avoids a visible font-swap flash on stream. `adjustFontFallback` (default on) kills CLS.
- Apply all `.variable` classes on `<html>`.

### 5.2 Tabular-numeral rule (`globals.css`) — apply to EVERY changing number
```css
.tabular{ font-feature-settings:'tnum' 1,'lnum' 1; font-variant-numeric: tabular-nums lining-nums; }
```
Attach `.tabular` to: scores, clock, minute badges, standings cells, stat KPIs, possession %, xG. Fixed-width digits prevent jitter when values tick.

### 5.3 Type scale (rem, 16px root @1080p; auto-2× at 4K via root font-size — see §6)
| Token | rem | px@1080p | Family | Weight | Letter-spacing | Line-height | Use |
|---|---|---|---|---|---|---|---|
| `score-hero` | 8.5 | 136 | display (Oswald) | 700 | -0.02em | 0.95 | Giant center scoreline |
| `score` | 5.0 | 80 | stat (Saira) | 700 | 0 | 1.0 | Scorebug digits (`.tabular`) |
| `display-1` | 4.0 | 64 | display | 700 | -0.01em | 1.0 | Segment titles ("HALF-TIME") |
| `display-2` | 3.0 | 48 | display | 600 | 0 | 1.05 | Panel headers |
| `h1` | 2.25 | 36 | display | 600 | 0.01em | 1.1 | Card titles / large team names |
| `h2` | 1.75 | 28 | condensed (Barlow) | 600 | 0.02em | 1.15 | Lower-third primary |
| `h3` | 1.5 | 24 | ui (Inter) | 600 | 0 | 1.2 | Sub-headers |
| `stat-lg` | 2.5 | 40 | stat (Saira) | 700 | 0 | 1.0 | Big KPI (`.tabular`) |
| `stat` | 1.5 | 24 | stat | 600 | 0 | 1.2 | Standings/stat cells (`.tabular`) |
| `body-lg` | 1.5 | 24 | ui | 500 | 0 | 1.5 | On-air body — **min on-screen size** |
| `body` | 1.25 | 20 | ui | 400 | 0 | 1.5 | Secondary UI (off-safe-area only) |
| `label` | 1.125 | 18 | condensed | 600 | 0.08em | 1.0 | Kickers/tags — UPPERCASE ("LIVE","GROUP A") |
| `caption` | 1.0 | 16 | ui | 500 | 0.04em | 1.3 | Timestamps, source credits |
| `ticker` | 1.375 | 22 | condensed | 600 | 0.04em | 1.0 | Bottom scrolling ticker |
| `clock` | 2.125 | 34 | stat (Saira) | 700 | 0 | 1.0 | Live match clock (`.tabular`) |

### 5.4 Usage rules
- **Oswald:** on-air only 500/600/700; never <500 (thin condensed shimmers under compression). 700 reserved for scores/hero.
- **Barlow Condensed:** 600 labels, 700 emphatic tickers; UPPERCASE + `+0.08em` for kickers.
- **Inter:** body 500 preferred over 400 on-air (survives bitrate). 600 for sub-headers.
- **Saira/numerals:** 600–700, always `.tabular`.
- **Rajdhani:** 600/700 only, UPPERCASE `+0.05em`, HUD chrome only.
- **Tracking:** display >48px = negative (-0.01→-0.02em); body 16–24px = 0; small UPPERCASE = +0.04→+0.10em; never letter-space tabular digits.
- **Line-height:** scores 0.95–1.0; headings 1.1–1.2; body 1.5; single-line stats/ticker 1.0.
- **Case:** UPPERCASE for display/labels/kickers; sentence case for body/descriptions.
- Reserve `#FFFFFF` for large scores; default text is `--ink-soft`. Gold is emphasis only (never body).

---

## 6. SPACING, RADIUS & 4K SCALING

### 6.1 Spacing scale (8px base)
```
4 · 8 · 16 · 24 · 32 · 48 · 64   (px @1080p)
```
Named: `xs=4 sm=8 md=16 lg=24 xl=32 2xl=48 3xl=64`. Global inter-panel gap = **24px**.

### 6.2 Border-radius scale
```
chip/pill=999px · chips=8px · cards=12px · panels=16px · modals/heavy-glass=20px
```

### 6.3 4K scaling — fixed-canvas + transform (recommended for OBS)
Author everything in one 1920×1080 space; scale the whole app. Do NOT rewrite per resolution.
```tsx
// StageScaler.tsx — wraps entire app
function useStageScale(){
  const [s,set]=useState(1);
  useEffect(()=>{ const fit=()=>set(Math.min(innerWidth/1920, innerHeight/1080));
    fit(); addEventListener('resize',fit); return ()=>removeEventListener('resize',fit); },[]);
  return s; // 1.0 @1080p, 2.0 @4K
}
// <div style={{width:1920,height:1080,transform:`scale(${s})`,transformOrigin:'top left',willChange:'transform'}}>
```
- All values authored in the 1920 space; transform is the ONLY thing that changes 1080p↔4K → deterministic, no reflow, crisp text (DOM/SVG re-rasterize at scaled size).
- Avoid `vw/vh` for typography — only StageScaler reads the viewport.
- R3F: `renderer.setPixelRatio(Math.min(devicePixelRatio,2))`, size canvas to the scaled stage rect, `frameloop="demand"` when idle to save GPU for OBS.
- Raster assets (crests, sponsor logos) ship at 2× (4K); `image-rendering:auto`.
- OBS: prefer authoring/capturing at 4K and letting OBS downscale to 1080p — sharper text than native 1080p.

---

## 7. TV-SAFE 16:9 GRID SPEC (1080p / 4K)

### 7.1 Canonical space + safe areas (SMPTE / EBU R95 on the 1920×1080 canvas)
| Zone | % inset | px inset @1080p (x/y) | px @4K | Usable box @1080p |
|---|---|---|---|---|
| Action-safe (93%) | 3.5% | 67 / 38 | 134 / 76 | 1786 × 1004 |
| Title-safe (90%) | 5% | 96 / 54 | 192 / 108 | 1728 × 972 |

Rules:
- All text/logos/scores/names → inside **title-safe (90%)**. Non-negotiable.
- Backgrounds / 3D / gradients / particles → bleed full 1920×1080 edge-to-edge.
- Structural panels → within **action-safe (93%)**.
- Apply `--vignette` full-frame so glow bleed doesn't clip on 1080p→4K scaling.
- Dev-only toggleable safe-area overlay: two outlined rects at the values above.

### 7.2 Grid
- **24 columns** on title-safe width (1728px): gutter **24px**, column **48px**.
- **12 rows** on 972px title-safe height: row gap 16px, row height ≈ 66px.

### 7.3 Five-region broadcast layout
```
┌───────────────────────────────────────────────────────────┐  full-bleed BG 1920×1080
│  HEADER  (h 96px)  logo · live clock · LIVE badge · phase   │  title-safe top = 54px
├──────────┬─────────────────────────────────┬──────────────┤
│  LEFT    │                                 │   RIGHT      │
│  (5 col) │        CENTER STAGE (14 col)    │   (5 col)    │  content band ≈ 788px
│ standings│  scorebug · pitch/3D · big score│ stats · form │
├──────────┴─────────────────────────────────┴──────────────┤
│  TICKER  (h 72px)  scrolling scores + headlines marquee     │  title-safe bottom = 54px
└───────────────────────────────────────────────────────────┘
```
```css
.stage{ display:grid;
  grid-template-columns: 67px 1fr 67px;               /* action-safe side rails */
  grid-template-rows: 38px auto 1fr auto 38px; }       /* as-margin·header·body·ticker·as-margin */
.body{ display:grid; grid-template-columns:repeat(24,1fr); gap:24px; }
.leftPanel{ grid-column:1 / 6; }    /* 5 cols  — standings / groups / fixtures */
.centerStage{ grid-column:6 / 20; } /* 14 cols — scorebug, 3D pitch, hero score */
.rightPanel{ grid-column:20 / 25; } /* 5 cols  — stats, top scorers, form */
```
| Region | Cols | h@1080p | Purpose |
|---|---|---|---|
| Header | 24 | 96 | Competition logo, live clock, LIVE badge, match phase, venue |
| Left | 5 | fill | Standings / group table / upcoming fixtures |
| Center | 14 | fill | Scoreboard, pitch/3D, key moment, big scoreline |
| Right | 5 | fill | Stats, top scorers, possession, form guide |
| Ticker | 24 | 72 | Scrolling scores + headlines marquee |

Ticker/header may touch action-safe edges, but their **text stays title-safe**.

### 7.4 Minimum legible TV text (authored @1080p; auto-2× @4K)
| Role | @1080p | Notes |
|---|---|---|
| Hero scoreline | 120–160px / 800 | `.tabular` |
| Team names (center) | 44–56px / 700 | UPPERCASE, +0.02em |
| Section titles | 32px / 700 | |
| Standings rows | 28px / 600, row height ≥ 48px | |
| Stat labels / captions | **24px / 500 — absolute floor** | |
| Ticker | 30px / 600 | |
| Live clock | 34px / 700 | `.tabular` |
| Never use | < 24px, weight < 500, hairline fonts | compression eats them |
- Contrast ≥ 7:1 for body; no pure-white on pure-black (use `--ink-soft` on `--bg-base`).
- Add `text-shadow: var(--text-scrim)` over busy/video backgrounds.

### 7.5 Layer depth (z-order, bottom→top)
bg mesh → ambient particles → glass panels → content → transition overlay → brand bug / LIVE (always top).

### 7.6 Single-source-of-truth constants
```ts
export const STAGE = { W:1920, H:1080 } as const;
export const SAFE = { action:{x:67,y:38}, title:{x:96,y:54} } as const;
export const GRID = { cols:24, gutter:24, colW:48 } as const;
export const REGION = { header:96, ticker:72, panelGap:24, rail:67 } as const;
export const TYPE_MIN = 24;                       // px @1080p hard floor
export const SPACE = [4,8,16,24,32,48,64] as const;
```

---

## 8. MOTION LANGUAGE (shared easing / duration)

```ts
export const ease = {
  out:   [0.16, 1, 0.3, 1],      // expo-out — panels entering (default)
  inOut: [0.83, 0, 0.17, 1],     // expo-inOut — full-screen wipes
  snap:  [0.34, 1.56, 0.64, 1],  // overshoot — chips/badges/score pop
} as const;
export const dur = { flash:0.18, quick:0.32, base:0.5, hero:0.8, wipe:0.9 } as const;
```
Rules: enter fast + decelerate (expo-out); reveal by clip/mask + directional slide; layer stagger **40–70ms** per child; exits quicker than entrances. Animate only `transform` / `opacity` / `clip-path` (compositor-friendly) + `will-change:transform` for 60 FPS; never animate width/height/top/left. Respect `prefers-reduced-motion` (drop pulses).

Key patterns: score odometer (old digit `translateY:-100%` out 0.18s, new in from below with `snap`); lower-third clip-wipe (`clip-path: inset(0 100% 0 0)` → `inset(0 0 0 0)` 0.45s expo-out); standings live reorder (Framer `layout`/`<Reorder>` + `layoutId`, 0.6s expo-out, flash moved row gold 0.5s); transition wipe-bar (`x:-110%`→`110%` 0.8s expo-inOut, swap scene at 50% cover).

---

## 9. TAILWIND THEME EXTENSION (ready to paste)

`tailwind.config.ts` → `theme.extend`:
```ts
extend: {
  colors: {
    bg: { void:'#05060D', base:'#0A0E1A', surface:'#111629', elevated:'#1A2138', overlay:'#232B45', panel:'#0B1120' },
    blue: { deep:'#0B1E5B', core:'#1E4BD8', bright:'#3B82F6', electric:'#38BDF8' },
    purple: { deep:'#2E1065', core:'#7C3AED', bright:'#A855F7', neon:'#C084FC' },
    ink: { DEFAULT:'#FFFFFF', soft:'#E8ECF5', mute:'#A9B2C9', faint:'#6B7593' },
    gold: { DEFAULT:'#FFC933', deep:'#E0A017', glow:'#FFDE7A' },
    live: { DEFAULT:'#22E07A', deep:'#0F9E52' },
    danger: { DEFAULT:'#FF3B4E', deep:'#C81E30' },
    silver: { DEFAULT:'#C7CEDB', glow:'#EAEFF7' },
    card: { yellow:'#FFCB2E' },
  },
  fontFamily: {
    display:   ['var(--font-display)','sans-serif'],            // Oswald
    condensed: ['var(--font-condensed)','sans-serif'],          // Barlow Condensed
    ui:        ['var(--font-ui)','system-ui','sans-serif'],     // Inter
    stat:      ['var(--font-stat)','sans-serif'],               // Saira Semi Condensed
    hud:       ['var(--font-hud)','sans-serif'],                // Rajdhani
  },
  fontSize: {
    'score-hero':['8.5rem',{lineHeight:'0.95',letterSpacing:'-0.02em',fontWeight:'700'}],
    'score':     ['5rem',  {lineHeight:'1',   letterSpacing:'0',      fontWeight:'700'}],
    'display-1': ['4rem',  {lineHeight:'1',   letterSpacing:'-0.01em',fontWeight:'700'}],
    'display-2': ['3rem',  {lineHeight:'1.05',letterSpacing:'0',      fontWeight:'600'}],
    'stat-lg':   ['2.5rem',{lineHeight:'1',   fontWeight:'700'}],
    'clock':     ['2.125rem',{lineHeight:'1', fontWeight:'700'}],
    'h1':        ['2.25rem',{lineHeight:'1.1',letterSpacing:'0.01em',fontWeight:'600'}],
    'h2':        ['1.75rem',{lineHeight:'1.15',letterSpacing:'0.02em',fontWeight:'600'}],
    'h3':        ['1.5rem', {lineHeight:'1.2', fontWeight:'600'}],
    'stat':      ['1.5rem', {lineHeight:'1.2', fontWeight:'600'}],
    'body-lg':   ['1.5rem', {lineHeight:'1.5', fontWeight:'500'}],
    'body':      ['1.25rem',{lineHeight:'1.5', fontWeight:'400'}],
    'ticker':    ['1.375rem',{lineHeight:'1',  letterSpacing:'0.04em',fontWeight:'600'}],
    'label':     ['1.125rem',{lineHeight:'1',  letterSpacing:'0.08em',fontWeight:'600'}],
    'caption':   ['1rem',   {lineHeight:'1.3', letterSpacing:'0.04em',fontWeight:'500'}],
  },
  spacing: { xs:'4px', sm:'8px', md:'16px', lg:'24px', xl:'32px', '2xl':'48px', '3xl':'64px',
             'safe-x':'96px', 'safe-y':'54px', 'as-x':'67px', 'as-y':'38px' },
  borderRadius: { chip:'8px', card:'12px', panel:'16px', modal:'20px' },
  boxShadow: {
    e1:'0 2px 8px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.06)',
    e2:'0 8px 24px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08)',
    e3:'0 16px 40px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.10)',
    e4:'0 24px 64px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.10)',
    e5:'0 32px 80px rgba(0,0,0,0.70), inset 0 1px 0 rgba(255,255,255,0.12)',
    'glow-blue-sm':'0 0 8px rgba(56,189,248,0.6), 0 0 20px rgba(56,189,248,0.35)',
    'glow-blue':'0 0 12px rgba(56,189,248,0.8), 0 0 32px rgba(56,189,248,0.5), 0 0 64px rgba(30,75,216,0.35)',
    'glow-purple':'0 0 12px rgba(168,85,247,0.7), 0 0 36px rgba(124,58,237,0.45), 0 0 72px rgba(124,58,237,0.25)',
    'glow-gold':'0 0 10px rgba(255,201,51,0.75), 0 0 28px rgba(255,201,51,0.45), 0 0 60px rgba(224,160,23,0.30)',
    'glow-green':'0 0 10px rgba(34,224,122,0.8), 0 0 26px rgba(34,224,122,0.45)',
    'glow-red':'0 0 10px rgba(255,59,78,0.8), 0 0 26px rgba(255,59,78,0.45)',
    'gold-bar':'0 0 12px rgba(255,201,51,0.7)',
    glass:'0 8px 32px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08)',
    'glass-heavy':'0 16px 48px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.10)',
  },
  backgroundImage: {
    'grad-brand':'linear-gradient(135deg, #1E4BD8 0%, #7C3AED 100%)',
    'grad-brand-tri':'linear-gradient(120deg, #0B1E5B 0%, #1E4BD8 45%, #7C3AED 100%)',
    'grad-electric':'linear-gradient(90deg, #38BDF8 0%, #7C3AED 100%)',
    'grad-gold':'linear-gradient(135deg, #FFDE7A 0%, #FFC933 45%, #E0A017 100%)',
    'grad-live':'linear-gradient(90deg, #22E07A 0%, #0F9E52 100%)',
    'grad-danger':'linear-gradient(135deg, #FF3B4E 0%, #C81E30 100%)',
    'grad-silver':'linear-gradient(135deg, #EAEFF7 0%, #C7CEDB 40%, #8A93A8 100%)',
    'glow-hero':'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(124,58,237,0.35) 0%, rgba(30,75,216,0.18) 40%, transparent 75%)',
    'glow-gold-r':'radial-gradient(circle at 50% 50%, rgba(255,201,51,0.30) 0%, transparent 70%)',
    'vignette':'radial-gradient(ellipse 120% 120% at 50% 45%, transparent 55%, rgba(5,6,13,0.75) 100%)',
    'grad-conic':'conic-gradient(from var(--angle,0deg), #38BDF8, #7C3AED, #FFC933, #38BDF8)',
    'bg-mesh':'radial-gradient(at 15% 20%, rgba(30,75,216,0.20) 0px, transparent 50%), radial-gradient(at 85% 15%, rgba(124,58,237,0.18) 0px, transparent 50%), radial-gradient(at 50% 90%, rgba(56,189,248,0.10) 0px, transparent 50%)',
  },
  backdropBlur: { glass:'20px', heavy:'32px', chip:'12px' },
  transitionTimingFunction: {
    'expo-out':'cubic-bezier(0.16,1,0.3,1)',
    'expo-inout':'cubic-bezier(0.83,0,0.17,1)',
    'snap':'cubic-bezier(0.34,1.56,0.64,1)',
  },
  keyframes: {
    livePulse: {
      '0%,100%':{ boxShadow:'0 0 6px rgba(34,224,122,0.9), 0 0 14px rgba(34,224,122,0.6)', opacity:'1' },
      '50%':    { boxShadow:'0 0 12px rgba(34,224,122,1), 0 0 28px rgba(34,224,122,0.8)', opacity:'0.55' },
    },
    tickerScroll: { '0%':{ transform:'translateX(0)' }, '100%':{ transform:'translateX(-50%)' } },
    wipeIn:   { '0%':{ clipPath:'inset(0 100% 0 0)' }, '100%':{ clipPath:'inset(0 0 0 0)' } },
    wipeBar:  { '0%':{ transform:'translateX(-110%)' }, '100%':{ transform:'translateX(110%)' } },
    scoreFlipIn: { '0%':{ transform:'translateY(100%)', opacity:'0' }, '100%':{ transform:'translateY(0)', opacity:'1' } },
    rimSpin:  { to:{ '--angle':'360deg' } },
    barGrow:  { '0%':{ transform:'scaleX(0)' }, '100%':{ transform:'scaleX(1)' } },
    meshDrift:{ '0%':{ backgroundPosition:'0% 0%,100% 0%,50% 100%' }, '100%':{ backgroundPosition:'6% 4%,94% 6%,52% 96%' } },
    flashGold:{ '0%':{ backgroundColor:'rgba(255,201,51,0.20)' }, '100%':{ backgroundColor:'transparent' } },
  },
  animation: {
    'live-pulse':'livePulse 1.4s ease-in-out infinite',
    'ticker':'tickerScroll 40s linear infinite',
    'wipe-in':'wipeIn 0.45s cubic-bezier(0.16,1,0.3,1) both',
    'wipe-bar':'wipeBar 0.8s cubic-bezier(0.83,0,0.17,1) both',
    'score-flip':'scoreFlipIn 0.18s cubic-bezier(0.34,1.56,0.64,1) both',
    'rim-spin':'rimSpin 6s linear infinite',
    'bar-grow':'barGrow 0.9s cubic-bezier(0.16,1,0.3,1) both',
    'mesh-drift':'meshDrift 30s ease-in-out infinite alternate',
    'flash-gold':'flashGold 0.6s ease-out both',
  },
}
```

Register `@property --angle{ syntax:'<angle>'; initial-value:0deg; inherits:false; }` in `globals.css` for the rotating conic rim. Enable Tailwind arbitrary `saturate()` in backdrop utilities via `backdrop-saturate-[160%]` alongside `backdrop-blur-glass`.
