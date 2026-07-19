/**
 * ============================================================================
 * SIMULATION PROBABILITY MODEL (DATA_MODEL §3.3–§3.5)
 * ============================================================================
 * Pure, deterministic per-minute functions. Everything takes an rng() sample
 * source so the engine can replay minute N identically. No side effects beyond
 * mutating the passed-in `SimMatchState` (which is itself derived from seed).
 *
 * Output events use the UI-facing `MatchEvent` type from `@/lib/types`.
 */

import type { MatchEvent, MatchEventType } from "@/lib/types";
import { clamp } from "@/lib/utils";
import type { TeamStrength } from "@/lib/data/seed/teams";

// ---------------------------------------------------------------------------
// Sim state types (adapted from DATA_MODEL §3.1 to string IDs)
// ---------------------------------------------------------------------------

export type SimStatus =
  | "UPCOMING"
  | "LIVE" // first half
  | "HT"
  | "LIVE_2H"
  | "ET" // extra time
  | "PEN"
  | "FINISHED";

export interface SimStats {
  possession: [number, number]; // sums to 100
  shots: [number, number];
  shotsOnTarget: [number, number];
  corners: [number, number];
  fouls: [number, number];
  yellow: [number, number];
  red: [number, number];
  offsides: [number, number];
  passes: [number, number];
  passAcc: [number, number]; // 0-100
  saves: [number, number];
  xG: [number, number]; // 2dp
}

export interface SimMatchState {
  id: string;
  stageCode: "GROUP" | "R32" | "R16" | "QF" | "SF" | "3RD" | "FINAL";
  home: string; // team id
  away: string; // team id
  status: SimStatus;
  minute: number; // 0..90(+ET)
  addedTime: number; // stoppage this half
  kickoffAt: number; // epoch ms (scheduled)
  clockStartedAt: number; // epoch ms of minute 0
  htStartedAt?: number;
  finishedAt?: number;
  score: [number, number];
  penalties?: [number, number];
  stats: SimStats;
  events: MatchEvent[]; // append-only, domain type
  momentum: number; // -100 (away) .. +100 (home)
  momentumTrail: { minute: number; value: number }[]; // for the on-screen wave
  manDown: [boolean, boolean];
  subs: [number, number]; // subs used per side
  seed: number;
  // squads for naming events (ids of players who can score/assist)
  scorers: [string[], string[]];
  scorerNames: [Record<string, string>, Record<string, string>];
}

type Side = 0 | 1;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const other = (s: Side): Side => (s === 0 ? 1 : 0);
const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

function momentumFor(m: SimMatchState, side: Side): number {
  return side === 0 ? m.momentum : -m.momentum;
}

let eventCounter = 0;
function nextEventId(m: SimMatchState): string {
  return `${m.id}-e${m.events.length}-${eventCounter++}`;
}

function teamIdFor(m: SimMatchState, side: Side): string {
  return side === 0 ? m.home : m.away;
}

/** Pick a plausible scorer/assister id+name for a side from its squad. */
function pickPlayer(m: SimMatchState, side: Side, rng: () => number): { id: string; name: string } {
  const ids = m.scorers[side];
  const names = m.scorerNames[side];
  if (!ids.length) return { id: `${teamIdFor(m, side)}-x`, name: "Unknown" };
  const id = ids[Math.floor(rng() * ids.length) % ids.length];
  return { id, name: names[id] ?? "Player" };
}

// ---------------------------------------------------------------------------
// Attack intensity & context modifiers (§3.3)
// ---------------------------------------------------------------------------

export function fatigueCurve(min: number): number {
  if (min < 15) return 0.85; // cagey opening
  if (min < 30) return 0.95;
  if (min < 60) return 1.0;
  if (min < 75) return 1.08;
  return 1.18; // 75'+ chaos
}

export function gameStateMod(m: SimMatchState, side: Side): number {
  const diff = m.score[side] - m.score[other(side)];
  if (diff <= -2) return 1.35;
  if (diff === -1) return 1.18;
  if (diff === 1) return 0.9;
  if (diff >= 2) return 0.8;
  return 1.0;
}

export function attackIntensity(A: TeamStrength, B: TeamStrength, m: SimMatchState, side: Side): number {
  const base = 0.135;
  const power = A.attack / B.defense; // ~0.7–1.6
  const tempo = A.tempo;
  const mom = 1 + (momentumFor(m, side) / 100) * 0.45;
  const fatigue = fatigueCurve(m.minute);
  const state = gameStateMod(m, side);
  const posShare = m.stats.possession[side] / 50;
  const manDown = m.manDown[side] ? 0.78 : m.manDown[other(side)] ? 1.15 : 1;
  return clamp(base * power * tempo * mom * fatigue * state * posShare * manDown, 0, 0.6);
}

// ---------------------------------------------------------------------------
// xG-driven shot resolution (§3.4)
// ---------------------------------------------------------------------------

/** Skewed toward low xG (mode ~0.07). */
export function betaShot(rng: () => number, quality: number): number {
  const base = Math.pow(rng(), 3.2) * 0.7;
  return clamp(base * quality + 0.02, 0.02, 0.85);
}

interface ShotResult {
  ev: MatchEvent;
  goal: boolean;
}

export function resolveShot(
  rng: () => number,
  A: TeamStrength,
  B: TeamStrength,
  m: SimMatchState,
  side: Side,
): ShotResult {
  let xg = betaShot(rng, A.attack / B.defense);
  const isBigChance = rng() < 0.06; // ~6% penalty / big chance
  if (isBigChance) xg = 0.76;

  m.stats.shots[side]++;
  m.stats.xG[side] = round2(m.stats.xG[side] + xg);

  const onTargetP = clamp(0.28 + xg * 0.55, 0.15, 0.9);
  const onTarget = rng() < onTargetP;
  if (onTarget) m.stats.shotsOnTarget[side]++;

  if (onTarget) {
    const goalP = clamp(xg * (1.15 - (B.defense - 0.6)), 0.02, 0.95);
    if (rng() < goalP) {
      return { ev: makeGoal(m, side, xg, isBigChance, rng), goal: true };
    }
    // Saved shot on target — credit the keeper.
    m.stats.saves[other(side)]++;
    return { ev: makeShotEvent(m, side, xg, true, rng, isBigChance), goal: false };
  }
  return { ev: makeShotEvent(m, side, xg, false, rng, isBigChance), goal: false };
}

function makeGoal(
  m: SimMatchState,
  side: Side,
  xg: number,
  penalty: boolean,
  rng: () => number,
): MatchEvent {
  const scorer = pickPlayer(m, side, rng);
  const assist = !penalty && rng() < 0.62 ? pickPlayer(m, side, rng) : undefined;
  const type: MatchEventType = penalty ? "PENALTY_GOAL" : "GOAL";
  return {
    id: nextEventId(m),
    minute: m.minute,
    extraMinute: extraMin(m),
    type,
    teamId: teamIdFor(m, side),
    playerId: scorer.id,
    playerName: scorer.name,
    assistName: assist?.name,
    detail: penalty ? "Penalty" : xg > 0.4 ? "Big chance finished" : undefined,
  };
}

/** A non-goal shot. Tagged with `shot`/`sot` flags for momentum weighting. */
function makeShotEvent(
  m: SimMatchState,
  side: Side,
  xg: number,
  onTarget: boolean,
  rng: () => number,
  bigChance: boolean,
): MatchEvent & { shot?: boolean; sot?: boolean } {
  // A missed penalty is a notable event.
  if (bigChance && !onTarget && rng() < 0.5) {
    const taker = pickPlayer(m, side, rng);
    return {
      id: nextEventId(m),
      minute: m.minute,
      extraMinute: extraMin(m),
      type: "PENALTY_MISS",
      teamId: teamIdFor(m, side),
      playerId: taker.id,
      playerName: taker.name,
      detail: "Penalty missed",
      shot: true,
      sot: false,
    };
  }
  const shooter = pickPlayer(m, side, rng);
  return {
    id: nextEventId(m),
    minute: m.minute,
    extraMinute: extraMin(m),
    type: "VAR", // non-goal shots aren't a first-class UI event type; carry as info detail
    teamId: teamIdFor(m, side),
    playerId: shooter.id,
    playerName: shooter.name,
    detail: onTarget ? "Shot on target (saved)" : "Shot off target",
    shot: true,
    sot: onTarget,
  };
}

// ---------------------------------------------------------------------------
// Cards (§3.5)
// ---------------------------------------------------------------------------

function secondYellowEligible(m: SimMatchState, side: Side): boolean {
  // A player already on a yellow — approximate by presence of a prior yellow.
  return m.stats.yellow[side] > 0 && m.minute > 55;
}

export function maybeCard(
  rng: () => number,
  A: TeamStrength,
  m: SimMatchState,
  side: Side,
): (MatchEvent & { card?: boolean }) | null {
  if (rng() >= 0.12 * A.discipline * gameStateMod(m, side)) return null;
  m.stats.fouls[side]++;
  const r = rng();
  const yellowP = 0.16 * A.discipline * (m.minute > 70 ? 1.4 : 1);
  const redP = 0.01 * A.discipline;

  if (r < redP) {
    m.stats.red[side]++;
    m.manDown[side] = true;
    return card(m, side, "RED_CARD", rng);
  }
  if (r < redP + yellowP) {
    if (secondYellowEligible(m, side) && rng() < 0.15) {
      m.stats.yellow[side]++;
      m.stats.red[side]++;
      m.manDown[side] = true;
      return card(m, side, "SECOND_YELLOW", rng);
    }
    m.stats.yellow[side]++;
    return card(m, side, "YELLOW_CARD", rng);
  }
  // A foul with no card — informational, weak momentum impact.
  const fouler = pickPlayer(m, side, rng);
  return {
    id: nextEventId(m),
    minute: m.minute,
    extraMinute: extraMin(m),
    type: "VAR",
    teamId: teamIdFor(m, side),
    playerId: fouler.id,
    playerName: fouler.name,
    detail: "Foul",
  };
}

function card(
  m: SimMatchState,
  side: Side,
  type: "YELLOW_CARD" | "RED_CARD" | "SECOND_YELLOW",
  rng: () => number,
): MatchEvent & { card: true } {
  const p = pickPlayer(m, side, rng);
  const detail =
    type === "YELLOW_CARD" ? "Yellow Card" : type === "RED_CARD" ? "Red Card" : "Second Yellow";
  return {
    id: nextEventId(m),
    minute: m.minute,
    extraMinute: extraMin(m),
    type,
    teamId: teamIdFor(m, side),
    playerId: p.id,
    playerName: p.name,
    detail,
    card: true,
  };
}

// ---------------------------------------------------------------------------
// Subs (§3.5)
// ---------------------------------------------------------------------------

export function maybeSub(rng: () => number, m: SimMatchState, side: Side): MatchEvent | null {
  if (m.subs[side] >= 5) return null;
  const p =
    m.minute === 46
      ? 0.35
      : m.minute >= 60 && m.minute <= 80
        ? 0.14
        : m.minute > 80
          ? 0.06
          : 0.02;
  if (rng() >= p) return null;
  m.subs[side]++;
  const on = pickPlayer(m, side, rng);
  const off = pickPlayer(m, side, rng);
  return {
    id: nextEventId(m),
    minute: m.minute,
    extraMinute: extraMin(m),
    type: "SUBSTITUTION",
    teamId: teamIdFor(m, side),
    playerId: on.id,
    playerName: on.name, // player coming IN
    assistName: off.name, // player going OFF
    detail: "Substitution",
  };
}

// ---------------------------------------------------------------------------
// Possession & momentum (§3.5)
// ---------------------------------------------------------------------------

export function updatePossession(rng: () => number, A: TeamStrength, B: TeamStrength, m: SimMatchState): void {
  const target = (50 * (A.tempo * A.attack)) / (A.tempo * A.attack + B.tempo * B.attack);
  const cur = m.stats.possession[0];
  const drift = (target - cur) * 0.08;
  const noise = (rng() - 0.5) * 3.2;
  const md = m.manDown[0] ? -1.5 : m.manDown[1] ? 1.5 : 0;
  const next = clamp(cur + drift + noise + md, 25, 75);
  m.stats.possession = [round1(next), round1(100 - next)];
}

/** Momentum — EMA of attacking impulses; decays each minute. */
export function updateMomentum(m: SimMatchState, ev?: MatchEvent & { shot?: boolean; sot?: boolean; corner?: boolean }): void {
  let impulse = 0;
  switch (ev?.type) {
    case "GOAL":
    case "PENALTY_GOAL":
      impulse = 55;
      break;
    case "RED_CARD":
    case "SECOND_YELLOW":
      impulse = -40; // hurts the carded side
      break;
    default:
      if (ev?.type === "SUBSTITUTION") impulse = 4;
      else if (ev?.sot) impulse = 14;
      else if (ev?.corner) impulse = 8;
      else if (ev?.shot) impulse = 6;
  }
  const signed = ev?.teamId === m.home ? impulse : ev?.teamId === m.away ? -impulse : 0;
  m.momentum = clamp(m.momentum * 0.9 + signed, -100, 100);
}

// ---------------------------------------------------------------------------
// Corners & offsides & VAR
// ---------------------------------------------------------------------------

export function cornerEvent(m: SimMatchState, side: Side): MatchEvent & { corner: true } {
  return {
    id: nextEventId(m),
    minute: m.minute,
    extraMinute: extraMin(m),
    type: "VAR",
    teamId: teamIdFor(m, side),
    detail: "Corner",
    corner: true,
  };
}

export function offsideEvent(m: SimMatchState, side: Side): MatchEvent {
  return {
    id: nextEventId(m),
    minute: m.minute,
    extraMinute: extraMin(m),
    type: "VAR",
    teamId: teamIdFor(m, side),
    detail: "Offside",
  };
}

export function varEvent(m: SimMatchState, rng: () => number): MatchEvent {
  const side: Side = rng() < 0.5 ? 0 : 1;
  const details = ["VAR check: goal", "VAR check: penalty", "VAR check: no penalty", "VAR review"];
  return {
    id: nextEventId(m),
    minute: m.minute,
    extraMinute: extraMin(m),
    type: "VAR",
    teamId: teamIdFor(m, side),
    detail: details[Math.floor(rng() * details.length)],
  };
}

// ---------------------------------------------------------------------------
// Milestone events
// ---------------------------------------------------------------------------

export function kickoffEvent(m: SimMatchState): MatchEvent {
  return { id: nextEventId(m), minute: 0, type: "KICKOFF", teamId: m.home, detail: "Kick-off" };
}
export function halfTimeEvent(m: SimMatchState): MatchEvent {
  return { id: nextEventId(m), minute: 45, extraMinute: m.addedTime || undefined, type: "HALFTIME", teamId: m.home, detail: "Half-time" };
}
export function fullTimeEvent(m: SimMatchState): MatchEvent {
  return { id: nextEventId(m), minute: 90, extraMinute: m.addedTime || undefined, type: "FULLTIME", teamId: m.home, detail: "Full-time" };
}

/** Current stoppage minute display (only inside stoppage windows). */
function extraMin(m: SimMatchState): number | undefined {
  if (m.status === "LIVE" && m.minute > 45) return m.minute - 45;
  if ((m.status === "LIVE_2H" || m.status === "ET") && m.minute > 90) return m.minute - 90;
  return undefined;
}

// ---------------------------------------------------------------------------
// Shootout (§3.6)
// ---------------------------------------------------------------------------

export function shootout(rng: () => number, A: TeamStrength, B: TeamStrength): [number, number] {
  let a = 0;
  let b = 0;
  let round = 0;
  const conv = (t: TeamStrength) => 0.75 + (t.attack - 0.6) * 0.3; // 0.75–0.86
  while (true) {
    if (round < 5) {
      if (rng() < conv(A)) a++;
      if (rng() < conv(B)) b++;
    } else {
      const ha = rng() < conv(A);
      const hb = rng() < conv(B);
      a += ha ? 1 : 0;
      b += hb ? 1 : 0;
      if (ha !== hb) break;
    }
    round++;
    if (round >= 5 && a !== b) break;
    if (round > 20) break; // safety
  }
  return [a, b];
}

export { round1, round2, other };
