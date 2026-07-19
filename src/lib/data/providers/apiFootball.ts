/* eslint-disable @typescript-eslint/no-explicit-any -- raw provider payloads are untyped external JSON; light-mapped per DATA_MODEL Part 2 */
/**
 * ============================================================================
 * API-Football adapter (DATA_MODEL §2.1)
 * ============================================================================
 * The primary real provider. The simulation output mirrors this API's shape,
 * so swapping is largely a mapping change. This adapter is intentionally light
 * (no Zod): it fetches, checks the envelope `errors` array even on HTTP 200,
 * and maps into the UI-facing domain types. If no key is configured it throws
 * a typed error so the factory falls back to the simulation.
 *
 * NOTE: This adapter only fully implements the accessors that a real feed can
 * cheaply satisfy; the full rich `getSnapshot()` composition still leans on the
 * seed data (venues/teams) for anything the free tier omits. It is designed to
 * COMPILE and behave sanely, not to be a complete production integration.
 */

import type { DataProvider } from "@/lib/data/provider";
import type {
  Bracket,
  GroupTable,
  Match,
  MatchEvent,
  MatchStatus,
  NewsItem,
  RankingRow,
  ScorerLeader,
  AssistLeader,
  GoalkeeperLeader,
  PlayerRatingLeader,
  Score,
  Stage,
  Team,
  Tournament,
  TournamentSnapshot,
  Venue,
} from "@/lib/types";
import { config } from "@/lib/config";
import { VENUES } from "@/lib/data/seed/venues";
import { TEAMS, getTeamByCode } from "@/lib/data/seed/teams";
import { GROUP_TABLES } from "@/lib/data/seed/groups";
import { buildBracket } from "@/lib/data/seed/bracket";

const BASE = "https://v3.football.api-sports.io";

interface Envelope<T> {
  get: string;
  errors: unknown[] | Record<string, unknown>;
  results: number;
  response: T[];
}

/** No-key sentinel so the factory can fall back cleanly. */
export class MissingKeyError extends Error {
  constructor(provider: string) {
    super(`[${provider}] no API key configured`);
    this.name = "MissingKeyError";
  }
}

function statusFromShort(short: string): MatchStatus {
  switch (short) {
    case "1H":
    case "LIVE":
      return "LIVE";
    case "HT":
      return "HALFTIME";
    case "2H":
      return "LIVE_2H";
    case "ET":
    case "BT":
      return "EXTRA_TIME";
    case "P":
      return "PENALTIES";
    case "FT":
    case "AET":
    case "PEN":
    case "AWD":
    case "WO":
      return "FINISHED";
    case "PST":
      return "POSTPONED";
    case "SUSP":
    case "INT":
      return "SUSPENDED";
    default:
      return "SCHEDULED";
  }
}

const STAGE_FROM_ROUND = (round: string): Stage => {
  const r = round.toLowerCase();
  if (r.includes("final") && !r.includes("semi") && !r.includes("quarter")) return "FINAL";
  if (r.includes("3rd") || r.includes("third")) return "THIRD_PLACE";
  if (r.includes("semi")) return "SEMI_FINAL";
  if (r.includes("quarter")) return "QUARTER_FINAL";
  if (r.includes("16")) return "ROUND_OF_16";
  if (r.includes("32")) return "ROUND_OF_32";
  return "GROUP";
};

export class ApiFootballProvider implements DataProvider {
  readonly id = "api-football";
  private key = process.env.API_FOOTBALL_KEY ?? process.env.NEXT_PUBLIC_API_FOOTBALL_KEY ?? "";

  private assertKey() {
    if (!this.key) throw new MissingKeyError(this.id);
  }

  private async fetchJson<T>(path: string): Promise<Envelope<T>> {
    this.assertKey();
    const res = await fetch(`${BASE}${path}`, {
      headers: { "x-apisports-key": this.key },
      // Broadcast: never cache live data at the fetch layer.
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`[api-football] HTTP ${res.status}`);
    const json = (await res.json()) as Envelope<T>;
    // Errors can arrive on HTTP 200 (quota / bad params).
    const errs = json.errors;
    const hasErrors = Array.isArray(errs) ? errs.length > 0 : Object.keys(errs ?? {}).length > 0;
    if (hasErrors) throw new Error(`[api-football] api error: ${JSON.stringify(errs)}`);
    return json;
  }

  // ---- mapping helpers -----------------------------------------------------

  private teamFromApi(t: { id?: number; name?: string; code?: string }): Team {
    const byCode = t.code ? getTeamByCode(t.code) : undefined;
    if (byCode) return byCode;
    const byName = TEAMS.find((x) => x.name === t.name);
    if (byName) return byName;
    // Minimal synthetic team when the real feed has one we don't seed.
    return {
      id: `t-api-${t.id ?? t.name ?? "unknown"}`,
      name: t.name ?? "Unknown",
      shortName: t.code ?? (t.name ?? "UNK").slice(0, 3).toUpperCase(),
      code: t.code ?? (t.name ?? "UNK").slice(0, 3).toUpperCase(),
      flag: "",
      primaryColor: "#1E3A8A",
      secondaryColor: "#FFFFFF",
    };
  }

  private mapFixture(raw: any): Match {
    const short = raw?.fixture?.status?.short ?? "NS";
    const home = this.teamFromApi(raw?.teams?.home ?? {});
    const away = this.teamFromApi(raw?.teams?.away ?? {});
    const score: Score = {
      home: raw?.goals?.home ?? 0,
      away: raw?.goals?.away ?? 0,
      halftimeHome: raw?.score?.halftime?.home ?? undefined,
      halftimeAway: raw?.score?.halftime?.away ?? undefined,
      penaltiesHome: raw?.score?.penalty?.home ?? undefined,
      penaltiesAway: raw?.score?.penalty?.away ?? undefined,
    };
    const round = raw?.league?.round ?? "Group Stage";
    const venue: Venue = VENUES.find((v) => v.name === raw?.fixture?.venue?.name) ?? VENUES[0];
    const events: MatchEvent[] = (raw?.events ?? []).map((e: any, idx: number) => ({
      id: `${raw?.fixture?.id}-${idx}`,
      minute: e?.time?.elapsed ?? 0,
      extraMinute: e?.time?.extra ?? undefined,
      type:
        e?.type === "Goal"
          ? "GOAL"
          : e?.type === "Card"
            ? e?.detail === "Red Card"
              ? "RED_CARD"
              : "YELLOW_CARD"
            : e?.type === "subst"
              ? "SUBSTITUTION"
              : "VAR",
      teamId: this.teamFromApi(e?.team ?? {}).id,
      playerName: e?.player?.name ?? undefined,
      assistName: e?.assist?.name ?? undefined,
      detail: e?.detail ?? undefined,
    }));
    return {
      id: String(raw?.fixture?.id ?? crypto.randomUUID?.() ?? Math.random()),
      stage: STAGE_FROM_ROUND(round),
      status: statusFromShort(short),
      minute: raw?.fixture?.status?.elapsed ?? 0,
      kickoff: raw?.fixture?.date ?? new Date().toISOString(),
      home,
      away,
      score,
      venue,
      competition: "FIFA World Cup 2026",
      round,
      events,
      referee: raw?.fixture?.referee ?? undefined,
    };
  }

  // ---- accessors -----------------------------------------------------------

  async getLiveMatches(): Promise<Match[]> {
    const env = await this.fetchJson<any>(`/fixtures?live=all`);
    return env.response
      .filter((r: any) => r?.league?.id === Number(config.competitionId))
      .map((r) => this.mapFixture(r));
  }

  async getUpcomingMatches(limit = 12): Promise<Match[]> {
    const env = await this.fetchJson<any>(
      `/fixtures?league=${config.competitionId}&season=${config.season}&next=${limit}`,
    );
    return env.response.map((r) => this.mapFixture(r));
  }

  async getFinishedMatches(limit = 12): Promise<Match[]> {
    const env = await this.fetchJson<any>(
      `/fixtures?league=${config.competitionId}&season=${config.season}&last=${limit}`,
    );
    return env.response.map((r) => this.mapFixture(r));
  }

  async getMatch(id: string): Promise<Match | null> {
    const env = await this.fetchJson<any>(`/fixtures?id=${id}`);
    const first = env.response[0];
    return first ? this.mapFixture(first) : null;
  }

  async getGroups(): Promise<GroupTable[]> {
    // Standings mapping is quirky (array-of-arrays); fall back to seed tables.
    return GROUP_TABLES;
  }

  async getBracket(): Promise<Bracket> {
    return buildBracket();
  }

  async getTopScorers(limit = 20): Promise<ScorerLeader[]> {
    const env = await this.fetchJson<any>(
      `/players/topscorers?league=${config.competitionId}&season=${config.season}`,
    );
    return env.response.slice(0, limit).map((r: any, i: number) => {
      const team = this.teamFromApi(r?.statistics?.[0]?.team ?? {});
      const stat = r?.statistics?.[0] ?? {};
      return {
        rank: i + 1,
        player: {
          id: String(r?.player?.id ?? i),
          name: r?.player?.name ?? "Player",
          teamId: team.id,
          number: 0,
          position: "FW",
          age: r?.player?.age ?? undefined,
          photo: r?.player?.photo ?? undefined,
        },
        team,
        goals: stat?.goals?.total ?? 0,
        assists: stat?.goals?.assists ?? 0,
        penalties: stat?.penalty?.scored ?? 0,
        minutes: stat?.games?.minutes ?? 0,
      } satisfies ScorerLeader;
    });
  }

  async getTopAssists(limit = 20): Promise<AssistLeader[]> {
    const env = await this.fetchJson<any>(
      `/players/topassists?league=${config.competitionId}&season=${config.season}`,
    );
    return env.response.slice(0, limit).map((r: any, i: number) => {
      const team = this.teamFromApi(r?.statistics?.[0]?.team ?? {});
      const stat = r?.statistics?.[0] ?? {};
      return {
        rank: i + 1,
        player: {
          id: String(r?.player?.id ?? i),
          name: r?.player?.name ?? "Player",
          teamId: team.id,
          number: 0,
          position: "MF",
        },
        team,
        assists: stat?.goals?.assists ?? 0,
        goals: stat?.goals?.total ?? 0,
      } satisfies AssistLeader;
    });
  }

  // Free-tier feeds rarely expose these cheaply — seed-backed fallbacks.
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
    // Compose a best-effort snapshot; anything the feed can't cheaply provide
    // is seed-backed so the UI always has a coherent frame.
    const [live, upcoming, finished, scorers, assists] = await Promise.all([
      this.getLiveMatches().catch(() => [] as Match[]),
      this.getUpcomingMatches().catch(() => [] as Match[]),
      this.getFinishedMatches().catch(() => [] as Match[]),
      this.getTopScorers().catch(() => [] as ScorerLeader[]),
      this.getTopAssists().catch(() => [] as AssistLeader[]),
    ]);
    return {
      tournament: await this.getTournament(),
      generatedAt: new Date().toISOString(),
      liveMatches: live,
      upcomingMatches: upcoming,
      finishedMatches: finished,
      groups: GROUP_TABLES,
      bracket: buildBracket(),
      topScorers: scorers,
      topAssists: assists,
      goalkeepers: [],
      playerRatings: [],
      rankings: await this.getRankings(),
      news: [],
      venues: VENUES,
      teams: TEAMS,
    };
  }
}
