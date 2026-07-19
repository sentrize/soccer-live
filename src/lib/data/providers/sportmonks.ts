/* eslint-disable @typescript-eslint/no-explicit-any -- raw provider payloads are untyped external JSON; light-mapped per DATA_MODEL Part 2 */
/**
 * ============================================================================
 * Sportmonks adapter (DATA_MODEL §2.2)
 * ============================================================================
 * Includes-driven API. Status lives in `state.developer_name`; home/away are
 * found via `participants[].meta.location`; the live score is the `scores`
 * entry with `description === 'CURRENT'`. This is a light, typed adapter — it
 * fetches, maps the essentials, and leans on seed data for the rest. Throws a
 * MissingKeyError (→ factory falls back to sim) when no token is set.
 */

import type { DataProvider } from "@/lib/data/provider";
import type {
  Bracket,
  GroupTable,
  Match,
  MatchStatus,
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
import { VENUES } from "@/lib/data/seed/venues";
import { TEAMS } from "@/lib/data/seed/teams";
import { GROUP_TABLES } from "@/lib/data/seed/groups";
import { buildBracket } from "@/lib/data/seed/bracket";
import { MissingKeyError } from "./apiFootball";

const BASE = "https://api.sportmonks.com/v3/football";

interface SmEnvelope<T> {
  data: T[];
  rate_limit?: { remaining: number };
}

/** Sportmonks `state.developer_name` → domain status. */
function statusFromState(devName: string): MatchStatus {
  const s = devName.toUpperCase();
  if (s.includes("INPLAY_1ST") || s === "LIVE" || s === "1ST_HALF") return "LIVE";
  if (s === "HT" || s.includes("HALF_TIME")) return "HALFTIME";
  if (s.includes("INPLAY_2ND") || s === "2ND_HALF") return "LIVE_2H";
  if (s.includes("EXTRA_TIME") || s === "ET") return "EXTRA_TIME";
  if (s.includes("PENALTIES") || s === "PENALTIES_SHOOTOUT") return "PENALTIES";
  if (s === "FT" || s === "AET" || s === "FT_PEN" || s.includes("FINISHED")) return "FINISHED";
  if (s.includes("POSTPONED")) return "POSTPONED";
  if (s.includes("SUSPENDED") || s.includes("INTERRUPTED")) return "SUSPENDED";
  return "SCHEDULED";
}

export class SportmonksProvider implements DataProvider {
  readonly id = "sportmonks";
  private token = process.env.SPORTMONKS_TOKEN ?? process.env.NEXT_PUBLIC_SPORTMONKS_TOKEN ?? "";

  private assertKey() {
    if (!this.token) throw new MissingKeyError(this.id);
  }

  private async fetchJson<T>(path: string): Promise<SmEnvelope<T>> {
    this.assertKey();
    const sep = path.includes("?") ? "&" : "?";
    const res = await fetch(`${BASE}${path}${sep}api_token=${this.token}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`[sportmonks] HTTP ${res.status}`);
    return (await res.json()) as SmEnvelope<T>;
  }

  private teamFrom(name?: string): Team {
    return TEAMS.find((t) => t.name === name) ?? TEAMS[0];
  }

  private mapFixture(raw: any): Match {
    const participants: any[] = raw?.participants ?? [];
    const homeP = participants.find((p) => p?.meta?.location === "home");
    const awayP = participants.find((p) => p?.meta?.location === "away");
    const home = this.teamFrom(homeP?.name);
    const away = this.teamFrom(awayP?.name);
    const currentScores: any[] = (raw?.scores ?? []).filter((s: any) => s?.description === "CURRENT");
    const homeGoals =
      currentScores.find((s) => s?.score?.participant === "home")?.score?.goals ?? 0;
    const awayGoals =
      currentScores.find((s) => s?.score?.participant === "away")?.score?.goals ?? 0;
    return {
      id: String(raw?.id ?? Math.random()),
      stage: "GROUP",
      status: statusFromState(raw?.state?.developer_name ?? "NS"),
      minute: raw?.periods?.find((p: any) => p?.ticking)?.minutes ?? 0,
      kickoff: raw?.starting_at ?? new Date().toISOString(),
      home,
      away,
      score: { home: homeGoals, away: awayGoals },
      venue: VENUES.find((v) => v.name === raw?.venue?.name) ?? VENUES[0],
      competition: "FIFA World Cup 2026",
      events: [],
    };
  }

  async getLiveMatches(): Promise<Match[]> {
    const env = await this.fetchJson<any>(
      `/livescores/inplay?include=participants;scores;state;periods`,
    );
    return env.data.map((r) => this.mapFixture(r));
  }

  async getUpcomingMatches(limit = 12): Promise<Match[]> {
    const env = await this.fetchJson<any>(`/fixtures/latest?include=participants;scores;state`);
    return env.data
      .filter((r: any) => statusFromState(r?.state?.developer_name ?? "NS") === "SCHEDULED")
      .slice(0, limit)
      .map((r) => this.mapFixture(r));
  }

  async getFinishedMatches(limit = 12): Promise<Match[]> {
    const env = await this.fetchJson<any>(`/fixtures/latest?include=participants;scores;state`);
    return env.data
      .filter((r: any) => statusFromState(r?.state?.developer_name ?? "NS") === "FINISHED")
      .slice(0, limit)
      .map((r) => this.mapFixture(r));
  }

  async getMatch(id: string): Promise<Match | null> {
    const env = await this.fetchJson<any>(
      `/fixtures/${id}?include=participants;scores;state;periods;venue`,
    );
    const first = env.data?.[0] ?? (env as any).data;
    return first ? this.mapFixture(first) : null;
  }

  // Seed-backed fallbacks for the heavier structures.
  async getGroups(): Promise<GroupTable[]> {
    return GROUP_TABLES;
  }
  async getBracket(): Promise<Bracket> {
    return buildBracket();
  }
  async getTopScorers(): Promise<ScorerLeader[]> {
    return [];
  }
  async getTopAssists(): Promise<AssistLeader[]> {
    return [];
  }
  async getGoalkeepers(): Promise<GoalkeeperLeader[]> {
    return [];
  }
  async getPlayerRatings(): Promise<PlayerRatingLeader[]> {
    return [];
  }
  async getRankings(): Promise<RankingRow[]> {
    return TEAMS.map((team, i) => ({ rank: i + 1, team, points: 1900 - i * 12 }));
  }
  async getNews(): Promise<NewsItem[]> {
    return [];
  }
  async getTeams(): Promise<Team[]> {
    return TEAMS;
  }
  async getTeam(id: string): Promise<Team | null> {
    return TEAMS.find((t) => t.id === id) ?? null;
  }
  async getVenues(): Promise<Venue[]> {
    return VENUES;
  }
  async getTournament(): Promise<Tournament> {
    return {
      id: "wc-2026",
      name: "FIFA World Cup 2026",
      season: 2026,
      hosts: ["USA", "Canada", "Mexico"],
      startDate: "2026-06-11",
      endDate: "2026-07-19",
      currentStage: "QUARTER_FINAL",
    };
  }

  async getSnapshot(): Promise<TournamentSnapshot> {
    const [live, upcoming, finished] = await Promise.all([
      this.getLiveMatches().catch(() => [] as Match[]),
      this.getUpcomingMatches().catch(() => [] as Match[]),
      this.getFinishedMatches().catch(() => [] as Match[]),
    ]);
    return {
      tournament: await this.getTournament(),
      generatedAt: new Date().toISOString(),
      liveMatches: live,
      upcomingMatches: upcoming,
      finishedMatches: finished,
      groups: GROUP_TABLES,
      bracket: buildBracket(),
      topScorers: [],
      topAssists: [],
      goalkeepers: [],
      playerRatings: [],
      rankings: await this.getRankings(),
      news: [],
      venues: VENUES,
      teams: TEAMS,
    };
  }
}
