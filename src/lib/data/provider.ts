import type {
  Bracket,
  GroupTable,
  Match,
  NewsItem,
  RankingRow,
  ScorerLeader,
  AssistLeader,
  GoalkeeperLeader,
  PlayerRatingLeader,
  Team,
  Tournament,
  TournamentSnapshot,
  Venue,
} from "@/lib/types";

/**
 * The single interface every data source implements. The UI never talks to a
 * provider directly — it consumes {@link TournamentSnapshot} via React Query.
 * Swapping providers is a one-line change (NEXT_PUBLIC_DATA_PROVIDER).
 */
export interface DataProvider {
  readonly id: string;

  /** One consistent snapshot of the whole tournament (drives the dashboard). */
  getSnapshot(): Promise<TournamentSnapshot>;

  // Fine-grained accessors (used by detail pages / specific scenes).
  getTournament(): Promise<Tournament>;
  getLiveMatches(): Promise<Match[]>;
  getUpcomingMatches(limit?: number): Promise<Match[]>;
  getFinishedMatches(limit?: number): Promise<Match[]>;
  getMatch(id: string): Promise<Match | null>;
  getGroups(): Promise<GroupTable[]>;
  getBracket(): Promise<Bracket>;
  getTopScorers(limit?: number): Promise<ScorerLeader[]>;
  getTopAssists(limit?: number): Promise<AssistLeader[]>;
  getGoalkeepers(limit?: number): Promise<GoalkeeperLeader[]>;
  getPlayerRatings(limit?: number): Promise<PlayerRatingLeader[]>;
  getRankings(limit?: number): Promise<RankingRow[]>;
  getNews(limit?: number): Promise<NewsItem[]>;
  getTeams(): Promise<Team[]>;
  getTeam(id: string): Promise<Team | null>;
  getVenues(): Promise<Venue[]>;
}

export type ProviderKind =
  | "simulation"
  | "api-football"
  | "sportmonks"
  | "football-data";
