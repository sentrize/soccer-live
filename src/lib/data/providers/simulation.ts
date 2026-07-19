/**
 * ============================================================================
 * SimulationProvider — DataProvider backed by the SimEngine
 * ============================================================================
 * Wraps a single {@link SimEngine} and exposes it through the provider
 * contract. Every accessor ticks the engine to `Date.now()` first so results
 * always reflect the current wall clock (idempotent / catch-up safe).
 */

import type { DataProvider } from "@/lib/data/provider";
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
import { SimEngine } from "@/lib/sim/engine";

export class SimulationProvider implements DataProvider {
  readonly id = "simulation";

  constructor(private engine: SimEngine) {}

  /** Advance to the current wall clock before reading. */
  private sync(): TournamentSnapshot {
    this.engine.tick(Date.now());
    return this.engine.getSnapshot(Date.now());
  }

  async getSnapshot(): Promise<TournamentSnapshot> {
    return this.sync();
  }

  async getTournament(): Promise<Tournament> {
    return this.sync().tournament;
  }

  async getLiveMatches(): Promise<Match[]> {
    return this.sync().liveMatches;
  }

  async getUpcomingMatches(limit?: number): Promise<Match[]> {
    const list = this.sync().upcomingMatches;
    return limit ? list.slice(0, limit) : list;
  }

  async getFinishedMatches(limit?: number): Promise<Match[]> {
    const list = this.sync().finishedMatches;
    return limit ? list.slice(0, limit) : list;
  }

  async getMatch(id: string): Promise<Match | null> {
    this.engine.tick(Date.now());
    return this.engine.getMatchById(id);
  }

  async getGroups(): Promise<GroupTable[]> {
    return this.sync().groups;
  }

  async getBracket(): Promise<Bracket> {
    return this.sync().bracket;
  }

  async getTopScorers(limit?: number): Promise<ScorerLeader[]> {
    const list = this.sync().topScorers;
    return limit ? list.slice(0, limit) : list;
  }

  async getTopAssists(limit?: number): Promise<AssistLeader[]> {
    const list = this.sync().topAssists;
    return limit ? list.slice(0, limit) : list;
  }

  async getGoalkeepers(limit?: number): Promise<GoalkeeperLeader[]> {
    const list = this.sync().goalkeepers;
    return limit ? list.slice(0, limit) : list;
  }

  async getPlayerRatings(limit?: number): Promise<PlayerRatingLeader[]> {
    const list = this.sync().playerRatings;
    return limit ? list.slice(0, limit) : list;
  }

  async getRankings(limit?: number): Promise<RankingRow[]> {
    const list = this.sync().rankings;
    return limit ? list.slice(0, limit) : list;
  }

  async getNews(limit?: number): Promise<NewsItem[]> {
    const list = this.sync().news;
    return limit ? list.slice(0, limit) : list;
  }

  async getTeams(): Promise<Team[]> {
    return this.sync().teams;
  }

  async getTeam(id: string): Promise<Team | null> {
    return this.sync().teams.find((t) => t.id === id) ?? null;
  }

  async getVenues(): Promise<Venue[]> {
    return this.sync().venues;
  }
}
