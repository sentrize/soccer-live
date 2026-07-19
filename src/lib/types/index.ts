/**
 * ============================================================================
 * DOMAIN MODEL — Football World Cup Live
 * ============================================================================
 * A provider-agnostic domain model. Every data provider (simulation,
 * API-Football, Sportmonks, Football-Data.org) maps its payloads INTO these
 * shapes so the entire UI depends only on this contract.
 */

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

export type ID = string;

export type MatchStatus =
  | "SCHEDULED" // not started
  | "LIVE" // in play, first half
  | "HALFTIME"
  | "LIVE_2H" // second half
  | "EXTRA_TIME"
  | "PENALTIES"
  | "FINISHED"
  | "POSTPONED"
  | "SUSPENDED";

export type Stage =
  | "GROUP"
  | "ROUND_OF_32"
  | "ROUND_OF_16"
  | "QUARTER_FINAL"
  | "SEMI_FINAL"
  | "THIRD_PLACE"
  | "FINAL";

export type QualificationStatus =
  | "QUALIFIED" // through to knockouts
  | "ADVANCING" // currently in a qualifying position
  | "PLAYOFF" // best-third-place / contention
  | "ELIMINATED"
  | "NONE";

export type MatchEventType =
  | "GOAL"
  | "OWN_GOAL"
  | "PENALTY_GOAL"
  | "PENALTY_MISS"
  | "YELLOW_CARD"
  | "RED_CARD"
  | "SECOND_YELLOW"
  | "SUBSTITUTION"
  | "VAR"
  | "KICKOFF"
  | "HALFTIME"
  | "FULLTIME";

export type PlayerPosition = "GK" | "DF" | "MF" | "FW";

// ---------------------------------------------------------------------------
// Core entities
// ---------------------------------------------------------------------------

export interface Team {
  id: ID;
  name: string;
  shortName: string;
  code: string; // 3-letter FIFA code, e.g. "BRA"
  flag: string; // URL or emoji
  logo?: string;
  primaryColor: string;
  secondaryColor: string;
  fifaRanking?: number;
  coach?: string;
  confederation?: "UEFA" | "CONMEBOL" | "CONCACAF" | "CAF" | "AFC" | "OFC";
}

export interface Player {
  id: ID;
  name: string;
  teamId: ID;
  number: number;
  position: PlayerPosition;
  age?: number;
  photo?: string;
  rating?: number; // 0-10 live rating
}

export interface Venue {
  id: ID;
  name: string;
  city: string;
  country: string;
  capacity: number;
  lat?: number;
  lng?: number;
  image?: string;
}

export interface Score {
  home: number;
  away: number;
  halftimeHome?: number;
  halftimeAway?: number;
  penaltiesHome?: number;
  penaltiesAway?: number;
}

export interface MatchEvent {
  id: ID;
  minute: number;
  extraMinute?: number;
  type: MatchEventType;
  teamId: ID;
  playerId?: ID;
  playerName?: string;
  assistName?: string;
  detail?: string;
}

export interface TeamMatchStats {
  possession: number; // 0-100
  shots: number;
  shotsOnTarget: number;
  corners: number;
  fouls: number;
  yellowCards: number;
  redCards: number;
  offsides: number;
  passes: number;
  passAccuracy: number; // 0-100
  xg: number; // expected goals
  saves: number;
}

export interface MatchStatistics {
  home: TeamMatchStats;
  away: TeamMatchStats;
}

export interface FormationPlayer {
  playerId: ID;
  name: string;
  number: number;
  position: PlayerPosition;
  gridX: number; // 0-1 across pitch width
  gridY: number; // 0-1 along pitch length
}

export interface Lineup {
  teamId: ID;
  formation: string; // e.g. "4-3-3"
  players: FormationPlayer[];
}

/** A single point in the live momentum graph (−100 away … +100 home). */
export interface MomentumPoint {
  minute: number;
  value: number;
}

export interface Match {
  id: ID;
  stage: Stage;
  group?: string; // e.g. "Group A"
  status: MatchStatus;
  minute: number; // current live minute (0 when scheduled)
  kickoff: string; // ISO datetime
  home: Team;
  away: Team;
  score: Score;
  venue: Venue;
  competition: string;
  round?: string;
  events: MatchEvent[];
  stats?: MatchStatistics;
  lineups?: { home: Lineup; away: Lineup };
  momentum?: MomentumPoint[];
  commentary?: string; // short live summary
  /** true briefly after a goal to trigger celebration FX. */
  justScored?: "home" | "away" | null;
  attendance?: number;
  referee?: string;
  weather?: StadiumWeather;
}

// ---------------------------------------------------------------------------
// Standings & leaderboards
// ---------------------------------------------------------------------------

export interface StandingRow {
  teamId: ID;
  team: Team;
  rank: number;
  played: number;
  won: number;
  draw: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: ("W" | "D" | "L")[]; // recent results, most recent last
  qualification: QualificationStatus;
}

export interface GroupTable {
  group: string; // "Group A"
  rows: StandingRow[];
}

export interface ScorerLeader {
  rank: number;
  player: Player;
  team: Team;
  goals: number;
  assists: number;
  penalties: number;
  minutes: number;
}

export interface AssistLeader {
  rank: number;
  player: Player;
  team: Team;
  assists: number;
  goals: number;
}

export interface GoalkeeperLeader {
  rank: number;
  player: Player;
  team: Team;
  cleanSheets: number;
  saves: number;
  goalsConceded: number;
  rating: number;
}

export interface PlayerRatingLeader {
  rank: number;
  player: Player;
  team: Team;
  rating: number;
}

export interface RankingRow {
  rank: number;
  team: Team;
  points: number;
  previousRank?: number;
}

// ---------------------------------------------------------------------------
// Bracket
// ---------------------------------------------------------------------------

export interface BracketSlot {
  teamId?: ID;
  team?: Team;
  score?: number;
  penalties?: number;
  winner?: boolean;
}

export interface BracketMatch {
  id: ID;
  stage: Stage;
  label: string; // "Semi-final 1"
  home: BracketSlot;
  away: BracketSlot;
  status: MatchStatus;
  kickoff?: string;
}

export interface Bracket {
  roundOf16: BracketMatch[];
  quarterFinals: BracketMatch[];
  semiFinals: BracketMatch[];
  thirdPlace?: BracketMatch;
  final?: BracketMatch;
}

// ---------------------------------------------------------------------------
// News / ticker
// ---------------------------------------------------------------------------

export type NewsCategory =
  | "BREAKING"
  | "TRANSFER"
  | "INJURY"
  | "OFFICIAL"
  | "WEATHER"
  | "MATCH_ALERT"
  | "KICKOFF";

export interface NewsItem {
  id: ID;
  category: NewsCategory;
  text: string;
  timestamp: string; // ISO
  teamId?: ID;
}

export interface StadiumWeather {
  venueId: ID;
  condition: "CLEAR" | "CLOUDY" | "RAIN" | "STORM" | "SNOW" | "WINDY";
  temperatureC: number;
  humidity: number;
  windKph: number;
}

// ---------------------------------------------------------------------------
// Tournament + aggregate snapshot
// ---------------------------------------------------------------------------

export interface Tournament {
  id: ID;
  name: string; // "FIFA World Cup 2026"
  season: number;
  logo?: string;
  hosts: string[];
  startDate: string;
  endDate: string;
  currentStage: Stage;
}

/**
 * A single consistent snapshot of the whole tournament, produced by the data
 * layer and consumed by every scene. This is the top-level query result.
 */
export interface TournamentSnapshot {
  tournament: Tournament;
  generatedAt: string; // ISO
  liveMatches: Match[];
  upcomingMatches: Match[];
  finishedMatches: Match[];
  groups: GroupTable[];
  bracket: Bracket;
  topScorers: ScorerLeader[];
  topAssists: AssistLeader[];
  goalkeepers: GoalkeeperLeader[];
  playerRatings: PlayerRatingLeader[];
  rankings: RankingRow[];
  news: NewsItem[];
  venues: Venue[];
  teams: Team[];
}
