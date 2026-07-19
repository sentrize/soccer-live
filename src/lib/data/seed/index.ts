/**
 * ============================================================================
 * SEED — assembly + getters
 * ============================================================================
 * A single import surface for all 2026 World Cup seed data. The simulation
 * engine and the (fallback) real providers both draw from here.
 */

export {
  VENUES,
  VENUE_META,
  VENUE_BY_SLUG,
  getVenue,
  getVenueBySlug,
  type VenueMeta,
} from "./venues";

export {
  TEAMS,
  TEAM_STRENGTHS,
  TEAM_POT,
  getTeam,
  getTeamByCode,
  getStrength,
  teamId,
  isHost,
  type TeamStrength,
} from "./teams";

export {
  GROUP_CODES,
  GROUP_LETTERS,
  GROUP_TABLES,
  GROUP_BY_NAME,
  groupOf,
  getGroups,
  type GroupLetter,
} from "./groups";

export {
  getSquad,
  getStarPlayers,
  getStartingXI,
  getPlayer,
  ALL_PLAYERS,
} from "./players";

export {
  KNOCKOUT_SEEDS,
  buildBracket,
  type KnockoutSeed,
} from "./bracket";
