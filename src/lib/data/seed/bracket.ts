/**
 * ============================================================================
 * SEED — late-knockout bracket (DATA_MODEL §4.4)
 * ============================================================================
 * Today (2026-07-11) is the final Quarter-final day.
 *  - QF1  ARG 2–1 ESP           (FT)      → SF1
 *  - QF2  FRA 0–0 BRA (4–2 pens) (PEN)    → SF1
 *  - QF3  ENG 1–1 POR            (LIVE)   → SF2   ← running sim state
 *  - QF4  NED v MAR              (20:00)  → SF2   ← upcoming tonight
 *  - SF1  ARG v FRA — Jul 14 Dallas · SF2 W-QF3 v W-QF4 — Jul 15 Atlanta
 *  - 3rd  Jul 18 Miami · Final Jul 19 New York New Jersey Stadium
 *
 * Emitted as the UI-facing `Bracket`/`BracketMatch` types. QF3's live score is
 * spliced in from the engine's running `SimMatchState` at snapshot time.
 */

import type { Bracket, BracketMatch, BracketSlot, MatchStatus, Team } from "@/lib/types";
import { getTeam, teamId } from "./teams";
import type { SimMatchState } from "@/lib/sim/model";

/** Seed row for a match the engine must instantiate (QF1–QF4). */
export interface KnockoutSeed {
  id: string;
  homeCode: string;
  awayCode: string;
  venueSlug: string;
  status: SimMatchState["status"];
  kickoffMs?: number; // for upcoming
  liveMinute?: number; // seed a running match at this minute
  finalScore?: [number, number]; // for FT/PEN determinism
  penalties?: [number, number];
}

const iso = (t: string) => new Date(t).getTime();

/**
 * Kickoff for QF4 ("tonight"). Anchored a couple of hours ahead of the actual
 * engine boot time so it always reads as a genuine UPCOMING marquee fixture,
 * regardless of the wall-clock date the app happens to boot on.
 */
export const QF4_KICKOFF = Date.now() + 2 * 3600_000;
/** QF3 has been live ~67 minutes at "now"; engine sets clockStartedAt accordingly. */
const QF3_LIVE_MINUTE = 67;

/**
 * Matches the SimEngine instantiates & replays. QF1/QF2 are forced FINISHED
 * with fixed final scores; QF3 runs live; QF4 waits for kickoff.
 * `kickoffMs` for finished games is a nominal past time (Jul 9).
 */
export const KNOCKOUT_SEEDS: KnockoutSeed[] = [
  {
    id: "QF1",
    homeCode: "ARG",
    awayCode: "ESP",
    venueSlug: "lax",
    status: "FINISHED",
    kickoffMs: iso("2026-07-09T16:00:00-07:00"),
    finalScore: [2, 1],
  },
  {
    id: "QF2",
    homeCode: "FRA",
    awayCode: "BRA",
    venueSlug: "kan",
    status: "FINISHED",
    kickoffMs: iso("2026-07-09T20:00:00-05:00"),
    finalScore: [0, 0],
    penalties: [4, 2],
  },
  {
    id: "QF3",
    homeCode: "ENG",
    awayCode: "POR",
    venueSlug: "bos",
    status: "LIVE_2H",
    liveMinute: QF3_LIVE_MINUTE,
  },
  {
    id: "QF4",
    homeCode: "NED",
    awayCode: "MAR",
    venueSlug: "lax",
    status: "UPCOMING",
    kickoffMs: QF4_KICKOFF,
  },
];

// ---------------------------------------------------------------------------
// Static bracket scaffolding (semis / 3rd / final are still to come)
// ---------------------------------------------------------------------------

function slot(code: string | undefined, score?: number, penalties?: number, winner?: boolean): BracketSlot {
  if (!code) return {};
  const team = getTeam(teamId(code));
  return {
    teamId: team?.id,
    team,
    score,
    penalties,
    winner,
  };
}

/** Build the full bracket, splicing live QF states in when provided. */
export function buildBracket(liveStates?: Map<string, SimMatchState>): Bracket {
  const qf3 = liveStates?.get("QF3");
  const qf4 = liveStates?.get("QF4");

  // QF1 — ARG 2–1 ESP (FT) → ARG win
  const QF1: BracketMatch = {
    id: "QF1",
    stage: "QUARTER_FINAL",
    label: "Quarter-final 1",
    home: slot("ARG", 2, undefined, true),
    away: slot("ESP", 1, undefined, false),
    status: "FINISHED",
    kickoff: "2026-07-09T23:00:00Z",
  };

  // QF2 — FRA 0–0 BRA, FRA win 4–2 on pens → FRA win
  const QF2: BracketMatch = {
    id: "QF2",
    stage: "QUARTER_FINAL",
    label: "Quarter-final 2",
    home: slot("FRA", 0, 4, true),
    away: slot("BRA", 0, 2, false),
    status: "FINISHED",
    kickoff: "2026-07-10T01:00:00Z",
  };

  // QF3 — ENG v POR, LIVE (live score if we have the sim state, else seed 1–1).
  const qf3Home = qf3 ? qf3.score[0] : 1;
  const qf3Away = qf3 ? qf3.score[1] : 1;
  const qf3Status: MatchStatus = qf3
    ? uiStatus(qf3.status)
    : "LIVE_2H";
  const QF3: BracketMatch = {
    id: "QF3",
    stage: "QUARTER_FINAL",
    label: "Quarter-final 3",
    home: slot("ENG", qf3Home),
    away: slot("POR", qf3Away),
    status: qf3Status,
    kickoff: "2026-07-11T19:00:00Z",
  };

  // QF4 — NED v MAR, upcoming tonight (or live/finished if the clock advanced).
  const qf4Home = qf4 && qf4.status !== "UPCOMING" ? qf4.score[0] : undefined;
  const qf4Away = qf4 && qf4.status !== "UPCOMING" ? qf4.score[1] : undefined;
  const QF4: BracketMatch = {
    id: "QF4",
    stage: "QUARTER_FINAL",
    label: "Quarter-final 4",
    home: slot("NED", qf4Home),
    away: slot("MAR", qf4Away),
    status: qf4 ? uiStatus(qf4.status) : "SCHEDULED",
    kickoff: new Date(QF4_KICKOFF).toISOString(),
  };

  // SF1 — ARG v FRA (known winners of QF1/QF2). SF2 — winners of QF3/QF4 TBD.
  const SF1: BracketMatch = {
    id: "SF1",
    stage: "SEMI_FINAL",
    label: "Semi-final 1",
    home: slot("ARG"),
    away: slot("FRA"),
    status: "SCHEDULED",
    kickoff: "2026-07-14T23:00:00Z",
  };
  const SF2: BracketMatch = {
    id: "SF2",
    stage: "SEMI_FINAL",
    label: "Semi-final 2",
    home: winnerSlot(QF3),
    away: winnerSlot(QF4),
    status: "SCHEDULED",
    kickoff: "2026-07-15T23:00:00Z",
  };

  const thirdPlace: BracketMatch = {
    id: "3P",
    stage: "THIRD_PLACE",
    label: "Third-place Play-off",
    home: {},
    away: {},
    status: "SCHEDULED",
    kickoff: "2026-07-18T19:00:00Z",
  };

  const final: BracketMatch = {
    id: "FIN",
    stage: "FINAL",
    label: "Final",
    home: {},
    away: {},
    status: "SCHEDULED",
    kickoff: "2026-07-19T19:00:00Z",
  };

  return {
    roundOf16: [], // R16 already concluded before today; not rendered in the late bracket
    quarterFinals: [QF1, QF2, QF3, QF4],
    semiFinals: [SF1, SF2],
    thirdPlace,
    final,
  };
}

/** Only surface a decided winner into the next round's slot. */
function winnerSlot(qf: BracketMatch): BracketSlot {
  if (qf.status !== "FINISHED") return {};
  const homeScore = (qf.home.score ?? 0) + (qf.home.penalties ?? 0) * 0.01;
  const awayScore = (qf.away.score ?? 0) + (qf.away.penalties ?? 0) * 0.01;
  const winner: Team | undefined = homeScore >= awayScore ? qf.home.team : qf.away.team;
  return winner ? { teamId: winner.id, team: winner } : {};
}

function uiStatus(s: SimMatchState["status"]): MatchStatus {
  switch (s) {
    case "UPCOMING":
      return "SCHEDULED";
    case "LIVE":
      return "LIVE";
    case "HT":
      return "HALFTIME";
    case "LIVE_2H":
      return "LIVE_2H";
    case "ET":
      return "EXTRA_TIME";
    case "PEN":
      return "PENALTIES";
    case "FINISHED":
      return "FINISHED";
    default:
      return "SCHEDULED";
  }
}
