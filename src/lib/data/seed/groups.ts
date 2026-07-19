/**
 * ============================================================================
 * SEED — 12 groups A–L + precomputed FINAL standings (DATA_MODEL §4.3 / §4.5)
 * ============================================================================
 * The group stage is OVER on today's date (QF matchday), so every group table
 * is precomputed as a COMPLETE table (played=3 each) with plausible
 * W/D/L/GF/GA/points/form and a qualification flag. We do NOT recompute
 * best-third qualifiers at runtime — they are baked in here.
 *
 * The placeholder "L" row from the spec is fixed to a fully-unique assignment
 * (`['Poland','Greece','Nigeria','Cameroon']`) so all 48 codes appear once.
 */

import type { GroupTable, QualificationStatus, StandingRow } from "@/lib/types";
import { hashString, seededRandom } from "@/lib/utils";
import { getTeam, teamId } from "./teams";

export type GroupLetter =
  | "A" | "B" | "C" | "D" | "E" | "F"
  | "G" | "H" | "I" | "J" | "K" | "L";

/**
 * Groups by team CODE (unique across all 48). Hosts pre-seeded: MEX→A, CAN→B,
 * USA→D. The first code in each group is the intended group winner.
 */
export const GROUP_CODES: Record<GroupLetter, [string, string, string, string]> = {
  A: ["MEX", "CRO", "ECU", "UZB"], // host Mexico
  B: ["CAN", "BEL", "EGY", "JOR"], // host Canada
  C: ["ARG", "NOR", "AUS", "CIV"],
  D: ["USA", "NED", "PAR", "NZL"], // host USA
  E: ["ESP", "SUI", "KOR", "KSA"],
  F: ["FRA", "SEN", "JPN", "CUW"],
  G: ["BRA", "MAR", "SCO", "QAT"],
  H: ["POR", "COL", "IRN", "PAN"],
  I: ["ENG", "URU", "GHA", "HAI"],
  J: ["GER", "AUT", "TUN", "CPV"],
  K: ["ITA", "DEN", "RSA", "CRC"],
  L: ["POL", "GRE", "NGA", "CMR"], // fixed placeholder row → all 48 unique
};

export const GROUP_LETTERS: GroupLetter[] = [
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L",
];

/**
 * Best-third qualifiers: 8 of the 12 third-placed teams advance. We bake this
 * in — the four groups whose third-placed team is ELIMINATED are the weakest.
 * These letters' third team is marked ELIMINATED; the rest PLAYOFF→qualified.
 */
const THIRD_ELIMINATED_GROUPS = new Set<GroupLetter>(["A", "F", "J", "L"]);

/** One row's stat line derived deterministically from rank + a group seed. */
interface RawLine {
  played: number;
  won: number;
  draw: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  form: ("W" | "D" | "L")[];
}

/**
 * Produce plausible, internally-consistent final lines for the 4 teams of a
 * group. rank 1 & 2 qualify directly; rank 3 depends on best-third baking; rank
 * 4 eliminated. Points/GD ordering always respects rank (higher rank = better).
 */
function buildGroupLines(letter: GroupLetter): RawLine[] {
  const rng = seededRandom(hashString(`group-${letter}`));

  // Points templates by finishing position (3 games). Winner strong, 4th weak.
  // Pick one plausible template per group deterministically.
  const templates: [number, number, number, number][] = [
    [9, 6, 4, 0],
    [7, 6, 4, 1],
    [9, 4, 3, 1],
    [7, 5, 3, 1],
    [7, 4, 4, 2],
    [9, 5, 1, 1],
  ];
  const pts = templates[Math.floor(rng() * templates.length)];

  const lines: RawLine[] = pts.map((points, i) => {
    // Derive W/D/L from points over 3 games (points = 3W + D).
    let won = 0;
    let draw = 0;
    if (points === 9) {
      won = 3;
    } else if (points === 7) {
      won = 2;
      draw = 1;
    } else if (points === 6) {
      won = 2;
      draw = 0;
    } else if (points === 5) {
      won = 1;
      draw = 2;
    } else if (points === 4) {
      won = 1;
      draw = 1;
    } else if (points === 3) {
      won = 1;
      draw = 0;
    } else if (points === 1) {
      won = 0;
      draw = 1;
    } else {
      won = 0;
      draw = 0;
    }
    const lost = 3 - won - draw;

    // Goals: winners score more, concede less. GD monotonic with rank.
    const gdTarget = [5, 2, 0, -5][i] + Math.floor(rng() * 3) - 1;
    const goalsFor = Math.max(won + 1, 2 + won * 2 + Math.floor(rng() * 3));
    const goalsAgainst = Math.max(0, goalsFor - gdTarget);

    // Form: 3 results consistent with W/D/L counts, most-recent last.
    const results: ("W" | "D" | "L")[] = [
      ...Array<"W">(won).fill("W"),
      ...Array<"D">(draw).fill("D"),
      ...Array<"L">(lost).fill("L"),
    ];
    // Deterministic shuffle.
    for (let k = results.length - 1; k > 0; k--) {
      const j = Math.floor(rng() * (k + 1));
      [results[k], results[j]] = [results[j], results[k]];
    }

    return {
      played: 3,
      won,
      draw,
      lost,
      goalsFor,
      goalsAgainst,
      points,
      form: results,
    };
  });

  return lines;
}

function qualificationFor(letter: GroupLetter, rank: number): QualificationStatus {
  if (rank === 1 || rank === 2) return "QUALIFIED";
  if (rank === 3) return THIRD_ELIMINATED_GROUPS.has(letter) ? "ELIMINATED" : "QUALIFIED";
  return "ELIMINATED";
}

function buildStandings(letter: GroupLetter): StandingRow[] {
  const codes = GROUP_CODES[letter];
  const lines = buildGroupLines(letter);
  return codes.map((code, i) => {
    const rank = i + 1;
    const line = lines[i];
    const team = getTeam(teamId(code))!;
    return {
      teamId: team.id,
      team,
      rank,
      played: line.played,
      won: line.won,
      draw: line.draw,
      lost: line.lost,
      goalsFor: line.goalsFor,
      goalsAgainst: line.goalsAgainst,
      goalDifference: line.goalsFor - line.goalsAgainst,
      points: line.points,
      form: line.form,
      qualification: qualificationFor(letter, rank),
    } satisfies StandingRow;
  });
}

/** All 12 group tables, ordered A–L, each fully ranked & complete. */
export const GROUP_TABLES: GroupTable[] = GROUP_LETTERS.map((letter) => ({
  group: `Group ${letter}`,
  rows: buildStandings(letter),
}));

/** Map "Group A" → GroupTable for quick lookup. */
export const GROUP_BY_NAME: Record<string, GroupTable> = Object.fromEntries(
  GROUP_TABLES.map((g) => [g.group, g]),
);

/** The group letter a given team code belongs to (or undefined). */
export function groupOf(code: string): GroupLetter | undefined {
  return GROUP_LETTERS.find((l) => GROUP_CODES[l].includes(code));
}

export function getGroups(): GroupTable[] {
  return GROUP_TABLES;
}
