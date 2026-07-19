/**
 * ============================================================================
 * SEED — squads per team (DATA_MODEL §1.4)
 * ============================================================================
 * A handful of recognisable star players (real names) for the top nations,
 * plus procedurally generated depth so every one of the 48 teams has a full,
 * deterministic 23-man squad. Positions/numbers/ages/ratings are stable
 * (seeded from the team code) so refreshes never reshuffle a squad.
 */

import type { Player, PlayerPosition } from "@/lib/types";
import { hashString, seededRandom, clamp } from "@/lib/utils";
import { TEAMS, TEAM_POT } from "./teams";

/** Squad size per nation. */
const SQUAD_SIZE = 23;

/** Position layout for a 23-man squad: 3 GK, 8 DF, 7 MF, 5 FW. */
const POSITION_PLAN: PlayerPosition[] = [
  ...Array<PlayerPosition>(3).fill("GK"),
  ...Array<PlayerPosition>(8).fill("DF"),
  ...Array<PlayerPosition>(7).fill("MF"),
  ...Array<PlayerPosition>(5).fill("FW"),
];

interface StarSeed {
  name: string;
  position: PlayerPosition;
  number: number;
  age: number;
  /** base rating 0-10; jittered a touch per-team so it isn't static. */
  rating: number;
}

/**
 * Recognisable stars for marquee nations. Kept intentionally short — enough to
 * headline scenes/leaderboards. Depth is filled procedurally.
 */
const STARS: Record<string, StarSeed[]> = {
  ARG: [
    { name: "Lionel Messi", position: "FW", number: 10, age: 38, rating: 8.9 },
    { name: "Julián Álvarez", position: "FW", number: 9, age: 25, rating: 8.4 },
    { name: "Lautaro Martínez", position: "FW", number: 22, age: 28, rating: 8.2 },
    { name: "Enzo Fernández", position: "MF", number: 24, age: 25, rating: 8.0 },
    { name: "Emiliano Martínez", position: "GK", number: 23, age: 33, rating: 8.1 },
  ],
  BRA: [
    { name: "Vinícius Júnior", position: "FW", number: 7, age: 25, rating: 8.6 },
    { name: "Rodrygo", position: "FW", number: 10, age: 25, rating: 8.2 },
    { name: "Endrick", position: "FW", number: 9, age: 19, rating: 7.9 },
    { name: "Bruno Guimarães", position: "MF", number: 8, age: 28, rating: 8.0 },
    { name: "Alisson", position: "GK", number: 1, age: 33, rating: 8.2 },
  ],
  FRA: [
    { name: "Kylian Mbappé", position: "FW", number: 10, age: 27, rating: 9.0 },
    { name: "Ousmane Dembélé", position: "FW", number: 11, age: 28, rating: 8.3 },
    { name: "Aurélien Tchouaméni", position: "MF", number: 8, age: 26, rating: 8.1 },
    { name: "William Saliba", position: "DF", number: 4, age: 25, rating: 8.2 },
    { name: "Mike Maignan", position: "GK", number: 16, age: 30, rating: 8.1 },
  ],
  ENG: [
    { name: "Jude Bellingham", position: "MF", number: 10, age: 22, rating: 8.7 },
    { name: "Harry Kane", position: "FW", number: 9, age: 32, rating: 8.6 },
    { name: "Bukayo Saka", position: "FW", number: 7, age: 24, rating: 8.4 },
    { name: "Phil Foden", position: "MF", number: 11, age: 25, rating: 8.2 },
    { name: "Jordan Pickford", position: "GK", number: 1, age: 32, rating: 7.9 },
  ],
  ESP: [
    { name: "Lamine Yamal", position: "FW", number: 19, age: 18, rating: 8.8 },
    { name: "Rodri", position: "MF", number: 16, age: 29, rating: 8.6 },
    { name: "Pedri", position: "MF", number: 8, age: 23, rating: 8.4 },
    { name: "Nico Williams", position: "FW", number: 17, age: 23, rating: 8.2 },
    { name: "Unai Simón", position: "GK", number: 23, age: 28, rating: 8.0 },
  ],
  POR: [
    { name: "Cristiano Ronaldo", position: "FW", number: 7, age: 41, rating: 8.1 },
    { name: "Rafael Leão", position: "FW", number: 15, age: 26, rating: 8.2 },
    { name: "Bruno Fernandes", position: "MF", number: 8, age: 31, rating: 8.4 },
    { name: "Bernardo Silva", position: "MF", number: 10, age: 31, rating: 8.3 },
    { name: "Diogo Costa", position: "GK", number: 22, age: 26, rating: 8.0 },
  ],
  GER: [
    { name: "Florian Wirtz", position: "MF", number: 10, age: 22, rating: 8.6 },
    { name: "Jamal Musiala", position: "MF", number: 14, age: 23, rating: 8.6 },
    { name: "Kai Havertz", position: "FW", number: 7, age: 26, rating: 8.1 },
    { name: "Antonio Rüdiger", position: "DF", number: 2, age: 33, rating: 8.0 },
    { name: "Marc-André ter Stegen", position: "GK", number: 1, age: 33, rating: 8.1 },
  ],
  NED: [
    { name: "Cody Gakpo", position: "FW", number: 11, age: 26, rating: 8.2 },
    { name: "Virgil van Dijk", position: "DF", number: 4, age: 34, rating: 8.3 },
    { name: "Frenkie de Jong", position: "MF", number: 21, age: 28, rating: 8.1 },
    { name: "Xavi Simons", position: "MF", number: 7, age: 22, rating: 8.0 },
    { name: "Bart Verbruggen", position: "GK", number: 1, age: 23, rating: 7.8 },
  ],
  BEL: [
    { name: "Kevin De Bruyne", position: "MF", number: 7, age: 34, rating: 8.5 },
    { name: "Jérémy Doku", position: "FW", number: 11, age: 23, rating: 8.0 },
    { name: "Romelu Lukaku", position: "FW", number: 9, age: 32, rating: 7.9 },
  ],
  USA: [
    { name: "Christian Pulisic", position: "FW", number: 10, age: 27, rating: 8.2 },
    { name: "Weston McKennie", position: "MF", number: 8, age: 27, rating: 7.8 },
    { name: "Gio Reyna", position: "MF", number: 7, age: 23, rating: 7.7 },
    { name: "Matt Turner", position: "GK", number: 1, age: 31, rating: 7.6 },
  ],
  MEX: [
    { name: "Santiago Giménez", position: "FW", number: 9, age: 24, rating: 7.9 },
    { name: "Edson Álvarez", position: "MF", number: 4, age: 28, rating: 7.9 },
    { name: "Guillermo Ochoa", position: "GK", number: 13, age: 40, rating: 7.5 },
  ],
  CAN: [
    { name: "Alphonso Davies", position: "DF", number: 19, age: 25, rating: 8.1 },
    { name: "Jonathan David", position: "FW", number: 20, age: 26, rating: 8.0 },
  ],
  NOR: [
    { name: "Erling Haaland", position: "FW", number: 9, age: 25, rating: 8.9 },
    { name: "Martin Ødegaard", position: "MF", number: 20, age: 27, rating: 8.4 },
  ],
  URU: [{ name: "Federico Valverde", position: "MF", number: 15, age: 27, rating: 8.4 }],
  COL: [{ name: "Luis Díaz", position: "FW", number: 7, age: 29, rating: 8.2 }],
  MAR: [{ name: "Achraf Hakimi", position: "DF", number: 2, age: 27, rating: 8.3 }],
  CRO: [{ name: "Luka Modrić", position: "MF", number: 10, age: 40, rating: 8.0 }],
  JPN: [{ name: "Takefusa Kubo", position: "FW", number: 11, age: 24, rating: 8.0 }],
  KOR: [{ name: "Son Heung-min", position: "FW", number: 7, age: 33, rating: 8.3 }],
  SEN: [{ name: "Nicolas Jackson", position: "FW", number: 9, age: 24, rating: 7.9 }],
  EGY: [{ name: "Mohamed Salah", position: "FW", number: 10, age: 33, rating: 8.6 }],
};

// --- Procedural name generation --------------------------------------------

const FIRST_NAMES = [
  "Luca", "Marco", "Diego", "Carlos", "Andrés", "Mateo", "Nicolás", "Santiago", "Thomas",
  "Lucas", "Gabriel", "Rafael", "Daniel", "Sergio", "Pablo", "Adam", "Noah", "Leon", "Felix",
  "Jonas", "Kevin", "Marcus", "Oscar", "Viktor", "Ivan", "Mario", "Youssef", "Karim", "Omar",
  "Ali", "Hassan", "Ibrahim", "Kwame", "Kofi", "Samuel", "David", "Michael", "James", "Ryan",
  "Hiroshi", "Kenji", "Min-jun", "Ji-ho", "Ahmed", "Emeka", "Sipho", "Diallo", "Amadou",
];

const LAST_NAMES = [
  "Silva", "Santos", "Rossi", "García", "Fernández", "López", "Martín", "Rodríguez", "Costa",
  "Pereira", "Almeida", "Müller", "Schmidt", "Fischer", "Weber", "Meyer", "Wagner", "Becker",
  "Johansson", "Andersen", "Nielsen", "Larsen", "Kovač", "Novák", "Horvat", "Popović",
  "Benali", "Haddad", "Traoré", "Diallo", "Mensah", "Owusu", "Okafor", "Ndiaye", "Cissé",
  "Tanaka", "Yamamoto", "Kim", "Park", "Lee", "Nakamura", "Abbas", "Rahman", "Khan",
  "Smith", "Brown", "Wilson", "Taylor", "Walker", "Clark", "Hughes", "Murphy", "Kelly",
];

/** Deterministically build a name from an index-seeded rng. */
function procName(rng: () => number): string {
  const f = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
  const l = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
  return `${f} ${l}`;
}

/** Base squad rating band by pot (stronger teams → higher depth ratings). */
function ratingBandFor(pot: 1 | 2 | 3 | 4): [number, number] {
  switch (pot) {
    case 1:
      return [7.0, 8.0];
    case 2:
      return [6.6, 7.6];
    case 3:
      return [6.2, 7.2];
    default:
      return [5.8, 6.8];
  }
}

// --- Build all squads -------------------------------------------------------

const SQUADS: Record<string, Player[]> = {};
const STARS_BY_TEAM: Record<string, Player[]> = {};

for (const team of TEAMS) {
  const rng = seededRandom(hashString(`squad-${team.code}`));
  const pot = TEAM_POT[team.id];
  const [rlo, rhi] = ratingBandFor(pot);
  const stars = STARS[team.code] ?? [];

  const players: Player[] = [];
  const starPlayers: Player[] = [];
  const usedNumbers = new Set<number>();

  // 1) Place stars first (they own their declared numbers/positions).
  stars.forEach((s, i) => {
    const p: Player = {
      id: `p-${team.code}-s${i}`,
      name: s.name,
      teamId: team.id,
      number: s.number,
      position: s.position,
      age: s.age,
      rating: round1(clamp(s.rating + (rng() - 0.5) * 0.2, 0, 10)),
    };
    players.push(p);
    starPlayers.push(p);
    usedNumbers.add(s.number);
  });

  // 2) Fill remaining slots procedurally to reach SQUAD_SIZE, honouring the
  //    positional plan while respecting positions already used by stars.
  const need = SQUAD_SIZE - players.length;
  // Recompute how many of each position we still require.
  const have: Record<PlayerPosition, number> = { GK: 0, DF: 0, MF: 0, FW: 0 };
  for (const p of players) have[p.position]++;
  const wants: Record<PlayerPosition, number> = { GK: 3, DF: 8, MF: 7, FW: 5 };

  const fillPlan: PlayerPosition[] = [];
  (Object.keys(wants) as PlayerPosition[]).forEach((pos) => {
    const remaining = Math.max(0, wants[pos] - have[pos]);
    for (let k = 0; k < remaining; k++) fillPlan.push(pos);
  });
  // If stars overflowed a position, top up with whatever the plan allows.
  while (fillPlan.length < need) fillPlan.push(POSITION_PLAN[fillPlan.length % POSITION_PLAN.length]);
  fillPlan.length = need;

  let numberCursor = 1;
  const nextNumber = () => {
    while (usedNumbers.has(numberCursor) && numberCursor < 40) numberCursor++;
    const n = numberCursor <= 39 ? numberCursor : Math.floor(rng() * 40) + 1;
    usedNumbers.add(n);
    numberCursor++;
    return n;
  };

  fillPlan.forEach((pos, i) => {
    const rating = round1(clamp(rlo + rng() * (rhi - rlo), 0, 10));
    const age = 19 + Math.floor(rng() * 18); // 19–36
    players.push({
      id: `p-${team.code}-${i}`,
      name: procName(rng),
      teamId: team.id,
      number: nextNumber(),
      position: pos,
      age,
      rating,
    });
  });

  // Sort: GK, DF, MF, FW then by number for stable presentation.
  const order: Record<PlayerPosition, number> = { GK: 0, DF: 1, MF: 2, FW: 3 };
  players.sort((a, b) => order[a.position] - order[b.position] || a.number - b.number);

  SQUADS[team.id] = players;
  STARS_BY_TEAM[team.id] = starPlayers.length ? starPlayers : players.slice(0, 3);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// --- Public API -------------------------------------------------------------

/** Full 23-man squad for a team id. */
export function getSquad(id: string): Player[] {
  return SQUADS[id] ?? [];
}

/** The recognisable / headline players for a team id (real names where seeded). */
export function getStarPlayers(id: string): Player[] {
  return STARS_BY_TEAM[id] ?? [];
}

/** Every player across all 48 squads (used to seed leaderboards). */
export const ALL_PLAYERS: Player[] = TEAMS.flatMap((t) => SQUADS[t.id]);

/** Lookup a single player by id. */
const PLAYER_BY_ID: Record<string, Player> = Object.fromEntries(
  ALL_PLAYERS.map((p) => [p.id, p]),
);
export function getPlayer(id: string): Player | undefined {
  return PLAYER_BY_ID[id];
}

/** A team's most likely starting XI (best-rated per positional shape 4-3-3). */
export function getStartingXI(id: string): Player[] {
  const squad = getSquad(id);
  const byPos = (pos: PlayerPosition) =>
    squad.filter((p) => p.position === pos).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  return [
    ...byPos("GK").slice(0, 1),
    ...byPos("DF").slice(0, 4),
    ...byPos("MF").slice(0, 3),
    ...byPos("FW").slice(0, 3),
  ];
}
