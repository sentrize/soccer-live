/**
 * ============================================================================
 * SEED — 48 unique nations (DATA_MODEL §4.3)
 * ============================================================================
 * Each nation is produced as the UI-facing `Team` type (string IDs, flag/logo
 * URLs from flagcdn). Alongside every team we derive a `TeamStrength` used by
 * the simulation engine — assigned by FIFA-rank "pot" band with small
 * deterministic jitter from `hashString(code)` so results are stable across
 * refreshes/restarts.
 */

import type { Team } from "@/lib/types";
import { hashString, clamp } from "@/lib/utils";

/** Simulation strength profile (DATA_MODEL §3.1). */
export interface TeamStrength {
  id: string;
  code: string;
  attack: number; // 0.60–0.95
  defense: number; // 0.60–0.95
  tempo: number; // 0.85–1.15 (event frequency)
  discipline: number; // 0.80–1.20 (card propensity; higher = dirtier)
  fifaRank: number;
}

type Confederation = NonNullable<Team["confederation"]>;

interface PoolRow {
  code: string;
  iso2: string;
  name: string;
  confederation: Confederation;
  pot: 1 | 2 | 3 | 4;
  coach: string;
  /** [primary, secondary] realistic kit hexes. */
  colors: [string, string];
}

/**
 * Canonical 48-team pool (DATA_MODEL §4.3). Every code is unique. FIFA ranks
 * are assigned deterministically below from a plausible ordering.
 */
const POOL: PoolRow[] = [
  // ---- POT 1 ----
  { code: "ARG", iso2: "ar", name: "Argentina", confederation: "CONMEBOL", pot: 1, coach: "Lionel Scaloni", colors: ["#6CACE4", "#FFFFFF"] },
  { code: "BRA", iso2: "br", name: "Brazil", confederation: "CONMEBOL", pot: 1, coach: "Dorival Júnior", colors: ["#FFDF00", "#009B3A"] },
  { code: "FRA", iso2: "fr", name: "France", confederation: "UEFA", pot: 1, coach: "Didier Deschamps", colors: ["#1E3A8A", "#FFFFFF"] },
  { code: "ENG", iso2: "gb-eng", name: "England", confederation: "UEFA", pot: 1, coach: "Thomas Tuchel", colors: ["#FFFFFF", "#CE1124"] },
  { code: "ESP", iso2: "es", name: "Spain", confederation: "UEFA", pot: 1, coach: "Luis de la Fuente", colors: ["#C60B1E", "#FFC400"] },
  { code: "POR", iso2: "pt", name: "Portugal", confederation: "UEFA", pot: 1, coach: "Roberto Martínez", colors: ["#006600", "#FF0000"] },
  { code: "GER", iso2: "de", name: "Germany", confederation: "UEFA", pot: 1, coach: "Julian Nagelsmann", colors: ["#000000", "#FFFFFF"] },
  { code: "NED", iso2: "nl", name: "Netherlands", confederation: "UEFA", pot: 1, coach: "Ronald Koeman", colors: ["#F36C21", "#003DA5"] },
  { code: "USA", iso2: "us", name: "USA", confederation: "CONCACAF", pot: 1, coach: "Mauricio Pochettino", colors: ["#0A3161", "#B31942"] },
  { code: "MEX", iso2: "mx", name: "Mexico", confederation: "CONCACAF", pot: 1, coach: "Javier Aguirre", colors: ["#006847", "#CE1126"] },
  { code: "CAN", iso2: "ca", name: "Canada", confederation: "CONCACAF", pot: 1, coach: "Jesse Marsch", colors: ["#FF0000", "#FFFFFF"] },
  { code: "BEL", iso2: "be", name: "Belgium", confederation: "UEFA", pot: 1, coach: "Rudi Garcia", colors: ["#E30613", "#FDDA24"] },
  // ---- POT 2 ----
  { code: "ITA", iso2: "it", name: "Italy", confederation: "UEFA", pot: 2, coach: "Luciano Spalletti", colors: ["#0066CC", "#FFFFFF"] },
  { code: "CRO", iso2: "hr", name: "Croatia", confederation: "UEFA", pot: 2, coach: "Zlatko Dalić", colors: ["#FF0000", "#FFFFFF"] },
  { code: "URU", iso2: "uy", name: "Uruguay", confederation: "CONMEBOL", pot: 2, coach: "Marcelo Bielsa", colors: ["#5CBFEB", "#0038A8"] },
  { code: "COL", iso2: "co", name: "Colombia", confederation: "CONMEBOL", pot: 2, coach: "Néstor Lorenzo", colors: ["#FCD116", "#003893"] },
  { code: "NOR", iso2: "no", name: "Norway", confederation: "UEFA", pot: 2, coach: "Ståle Solbakken", colors: ["#BA0C2F", "#00205B"] },
  { code: "MAR", iso2: "ma", name: "Morocco", confederation: "CAF", pot: 2, coach: "Walid Regragui", colors: ["#C1272D", "#006233"] },
  { code: "JPN", iso2: "jp", name: "Japan", confederation: "AFC", pot: 2, coach: "Hajime Moriyasu", colors: ["#0033A0", "#FFFFFF"] },
  { code: "KOR", iso2: "kr", name: "South Korea", confederation: "AFC", pot: 2, coach: "Hong Myung-bo", colors: ["#C60C30", "#003478"] },
  { code: "SEN", iso2: "sn", name: "Senegal", confederation: "CAF", pot: 2, coach: "Pape Thiaw", colors: ["#00853F", "#FDEF42"] },
  { code: "SUI", iso2: "ch", name: "Switzerland", confederation: "UEFA", pot: 2, coach: "Murat Yakin", colors: ["#D52B1E", "#FFFFFF"] },
  { code: "DEN", iso2: "dk", name: "Denmark", confederation: "UEFA", pot: 2, coach: "Brian Riemer", colors: ["#C60C30", "#FFFFFF"] },
  { code: "AUT", iso2: "at", name: "Austria", confederation: "UEFA", pot: 2, coach: "Ralf Rangnick", colors: ["#ED2939", "#FFFFFF"] },
  // ---- POT 3 ----
  { code: "POL", iso2: "pl", name: "Poland", confederation: "UEFA", pot: 3, coach: "Michał Probierz", colors: ["#DC143C", "#FFFFFF"] },
  { code: "ECU", iso2: "ec", name: "Ecuador", confederation: "CONMEBOL", pot: 3, coach: "Sebastián Beccacece", colors: ["#FFD100", "#0072CE"] },
  { code: "PAR", iso2: "py", name: "Paraguay", confederation: "CONMEBOL", pot: 3, coach: "Gustavo Alfaro", colors: ["#D52B1E", "#0038A8"] },
  { code: "AUS", iso2: "au", name: "Australia", confederation: "AFC", pot: 3, coach: "Tony Popovic", colors: ["#FFCD00", "#00843D"] },
  { code: "IRN", iso2: "ir", name: "Iran", confederation: "AFC", pot: 3, coach: "Amir Ghalenoei", colors: ["#FFFFFF", "#239F40"] },
  { code: "TUN", iso2: "tn", name: "Tunisia", confederation: "CAF", pot: 3, coach: "Sami Trabelsi", colors: ["#E70013", "#FFFFFF"] },
  { code: "EGY", iso2: "eg", name: "Egypt", confederation: "CAF", pot: 3, coach: "Hossam Hassan", colors: ["#CE1126", "#000000"] },
  { code: "GHA", iso2: "gh", name: "Ghana", confederation: "CAF", pot: 3, coach: "Otto Addo", colors: ["#FCD116", "#006B3F"] },
  { code: "CIV", iso2: "ci", name: "Ivory Coast", confederation: "CAF", pot: 3, coach: "Emerse Faé", colors: ["#FF8200", "#009E60"] },
  { code: "RSA", iso2: "za", name: "South Africa", confederation: "CAF", pot: 3, coach: "Hugo Broos", colors: ["#007A4D", "#FFB612"] },
  { code: "SCO", iso2: "gb-sct", name: "Scotland", confederation: "UEFA", pot: 3, coach: "Steve Clarke", colors: ["#0065BF", "#FFFFFF"] },
  { code: "CRC", iso2: "cr", name: "Costa Rica", confederation: "CONCACAF", pot: 3, coach: "Miguel Herrera", colors: ["#CE1126", "#002B7F"] },
  // ---- POT 4 ----
  { code: "CPV", iso2: "cv", name: "Cape Verde", confederation: "CAF", pot: 4, coach: "Bubista", colors: ["#003893", "#CF2027"] },
  { code: "KSA", iso2: "sa", name: "Saudi Arabia", confederation: "AFC", pot: 4, coach: "Hervé Renard", colors: ["#006C35", "#FFFFFF"] },
  { code: "QAT", iso2: "qa", name: "Qatar", confederation: "AFC", pot: 4, coach: "Julen Lopetegui", colors: ["#8A1538", "#FFFFFF"] },
  { code: "UZB", iso2: "uz", name: "Uzbekistan", confederation: "AFC", pot: 4, coach: "Timur Kapadze", colors: ["#0099B5", "#FFFFFF"] },
  { code: "JOR", iso2: "jo", name: "Jordan", confederation: "AFC", pot: 4, coach: "Jamal Sellami", colors: ["#007A3D", "#CE1126"] },
  { code: "NZL", iso2: "nz", name: "New Zealand", confederation: "OFC", pot: 4, coach: "Darren Bazeley", colors: ["#FFFFFF", "#000000"] },
  { code: "PAN", iso2: "pa", name: "Panama", confederation: "CONCACAF", pot: 4, coach: "Thomas Christiansen", colors: ["#DA121A", "#005293"] },
  { code: "HAI", iso2: "ht", name: "Haiti", confederation: "CONCACAF", pot: 4, coach: "Sébastien Migné", colors: ["#00209F", "#D21034"] },
  { code: "CUW", iso2: "cw", name: "Curaçao", confederation: "CONCACAF", pot: 4, coach: "Dick Advocaat", colors: ["#002B7F", "#F9E814"] },
  { code: "CMR", iso2: "cm", name: "Cameroon", confederation: "CAF", pot: 4, coach: "Marc Brys", colors: ["#007A5E", "#CE1126"] },
  { code: "NGA", iso2: "ng", name: "Nigeria", confederation: "CAF", pot: 4, coach: "Éric Chelle", colors: ["#008751", "#FFFFFF"] },
  { code: "GRE", iso2: "gr", name: "Greece", confederation: "UEFA", pot: 4, coach: "Ivan Jovanović", colors: ["#0D5EAF", "#FFFFFF"] },
];

/**
 * FIFA ranking assignment. We order the pool roughly by pot then by a
 * deterministic per-code jitter so ranks are plausible and stable. Pot 1 gets
 * ranks ~1-16, pot 2 ~17-28, pot 3 ~29-44, pot 4 ~45-70.
 */
const POT_RANK_BASE: Record<1 | 2 | 3 | 4, number> = { 1: 1, 2: 17, 3: 29, 4: 45 };

function fifaRankFor(row: PoolRow, indexWithinPot: number): number {
  return POT_RANK_BASE[row.pot] + indexWithinPot;
}

/**
 * Derive a `TeamStrength` from pot band + deterministic jitter.
 * pot → attack/defense band: 1 → 0.85–0.95, 2 → 0.78–0.88, 3 → 0.70–0.80, 4 → 0.60–0.72.
 */
function strengthFor(row: PoolRow, id: string, fifaRank: number): TeamStrength {
  const bands: Record<1 | 2 | 3 | 4, [number, number]> = {
    1: [0.85, 0.95],
    2: [0.78, 0.88],
    3: [0.7, 0.8],
    4: [0.6, 0.72],
  };
  const [lo, hi] = bands[row.pot];
  const h = hashString(row.code);
  // Three decorrelated jitter values in [0,1) from disjoint bit-slices of the hash.
  const jA = ((h >>> 0) & 0xffff) / 0xffff;
  const jD = ((h >>> 8) & 0xffff) / 0xffff;
  const jT = ((h >>> 16) & 0xffff) / 0xffff;
  const jC = ((h >>> 24) & 0xff) / 0xff;

  const attack = clamp(lo + jA * (hi - lo), 0.6, 0.95);
  const defense = clamp(lo + jD * (hi - lo), 0.6, 0.95);
  const tempo = clamp(0.85 + jT * 0.3, 0.85, 1.15); // 0.85–1.15
  const discipline = clamp(0.8 + jC * 0.4, 0.8, 1.2); // 0.80–1.20

  return {
    id,
    code: row.code,
    attack: round2(attack),
    defense: round2(defense),
    tempo: round2(tempo),
    discipline: round2(discipline),
    fifaRank,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

const HOSTS = new Set(["USA", "CAN", "MEX"]);

// --- Build tables ----------------------------------------------------------

const potCounters: Record<1 | 2 | 3 | 4, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };

/** Full team list, in pool order. `id` = "t-<code lowercased>". */
export const TEAMS: Team[] = POOL.map((row) => {
  const id = `t-${row.code.toLowerCase()}`;
  const fifaRank = fifaRankFor(row, potCounters[row.pot]++);
  const [primary, secondary] = row.colors;
  const flag = `https://flagcdn.com/w320/${row.iso2}.png`;
  return {
    id,
    name: row.name,
    shortName: row.name.length > 11 ? row.code : row.name,
    code: row.code,
    flag,
    logo: flag,
    primaryColor: primary,
    secondaryColor: secondary,
    fifaRanking: fifaRank,
    coach: row.coach,
    confederation: row.confederation,
  } satisfies Team;
});

/** Strength table, keyed the same way. Recompute pot counters for rank match. */
const rankByCode: Record<string, number> = Object.fromEntries(
  TEAMS.map((t) => [t.code, t.fifaRanking!]),
);

export const TEAM_STRENGTHS: Record<string, TeamStrength> = Object.fromEntries(
  POOL.map((row) => {
    const id = `t-${row.code.toLowerCase()}`;
    return [id, strengthFor(row, id, rankByCode[row.code])];
  }),
);

/** Pot band per team id (used by squad/star generation and standings). */
export const TEAM_POT: Record<string, 1 | 2 | 3 | 4> = Object.fromEntries(
  POOL.map((row) => [`t-${row.code.toLowerCase()}`, row.pot]),
);

// --- Lookups ---------------------------------------------------------------

const BY_ID: Record<string, Team> = Object.fromEntries(TEAMS.map((t) => [t.id, t]));
const BY_CODE: Record<string, Team> = Object.fromEntries(TEAMS.map((t) => [t.code, t]));

export function getTeam(id: string): Team | undefined {
  return BY_ID[id];
}

export function getTeamByCode(code: string): Team | undefined {
  return BY_CODE[code];
}

export function teamId(code: string): string {
  return `t-${code.toLowerCase()}`;
}

export function getStrength(id: string): TeamStrength {
  return TEAM_STRENGTHS[id];
}

export function isHost(code: string): boolean {
  return HOSTS.has(code);
}
