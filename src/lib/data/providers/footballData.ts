/* eslint-disable @typescript-eslint/no-explicit-any -- raw provider payloads are untyped external JSON; light-mapped per DATA_MODEL Part 2 */
/**
 * ============================================================================
 * Football-Data.org adapter (DATA_MODEL §2.3)
 * ============================================================================
 * Free-tier / fallback provider. Flat envelope `{ count, matches|standings|
 * scorers }`, auth via `X-Auth-Token`, 10 req/min (429 on exceed). The free
 * tier omits lineups/cards/subs/statistics and has an unreliable `minute`, so
 * the sim covers live richness — this adapter is a metadata/standings/scorers
 * fallback only. Throws MissingKeyError (→ sim fallback) when no token is set.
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
  Stage,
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

const BASE = "https://api.football-data.org/v4";

function statusFrom(s: string): MatchStatus {
  switch (s) {
    case "IN_PLAY":
      return "LIVE";
    case "PAUSED":
      return "HALFTIME";
    case "FINISHED":
    case "AWARDED":
      return "FINISHED";
    case "SUSPENDED":
      return "SUSPENDED";
    case "POSTPONED":
    case "CANCELLED":
      return "POSTPONED";
    default:
      return "SCHEDULED";
  }
}

const STAGE_FROM: Record<string, Stage> = {
  GROUP_STAGE: "GROUP",
  LAST_32: "ROUND_OF_32",
  LAST_16: "ROUND_OF_16",
  QUARTER_FINALS: "QUARTER_FINAL",
  SEMI_FINALS: "SEMI_FINAL",
  THIRD_PLACE: "THIRD_PLACE",
  FINAL: "FINAL",
};

const STAGE_ORDER: Stage[] = [
  "GROUP",
  "ROUND_OF_32",
  "ROUND_OF_16",
  "QUARTER_FINAL",
  "SEMI_FINAL",
  "THIRD_PLACE",
  "FINAL",
];

/** Current broadcast stage = the next match to be played, else the most
 * advanced stage that has taken place. Reflects reality, not a hardcode. */
function currentStageFromMatches(all: Match[]): Stage {
  const pending = all
    .filter((m) => m.status !== "FINISHED")
    .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
  if (pending.length) return pending[0].stage;
  let best: Stage = "GROUP";
  for (const m of all) {
    if (STAGE_ORDER.indexOf(m.stage) > STAGE_ORDER.indexOf(best)) best = m.stage;
  }
  return best;
}

export class FootballDataProvider implements DataProvider {
  readonly id = "football-data";
  private token = process.env.FOOTBALL_DATA_TOKEN ?? process.env.NEXT_PUBLIC_FOOTBALL_DATA_TOKEN ?? "";

  private assertKey() {
    if (!this.token) throw new MissingKeyError(this.id);
  }

  private async fetchJson<T>(path: string): Promise<T> {
    this.assertKey();
    const res = await fetch(`${BASE}${path}`, {
      headers: { "X-Auth-Token": this.token },
      cache: "no-store",
    });
    if (res.status === 429) throw new Error("[football-data] rate limited (429)");
    if (!res.ok) throw new Error(`[football-data] HTTP ${res.status}`);
    return (await res.json()) as T;
  }

  /** Match a Football-Data team object to a seed team, or synthesize one from
   * the real payload (real crest/name) so teams outside the 48-seed still show. */
  private teamFromRaw(raw: any): Team {
    if (!raw) return TEAMS[0];
    const { name, shortName, tla, crest, id } = raw;
    const found = TEAMS.find(
      (t) => t.name === name || t.code === tla || t.shortName === shortName || t.name === shortName,
    );
    if (found) return found;
    return {
      id: `fd-${id ?? tla ?? name}`,
      name: name ?? shortName ?? "TBD",
      shortName: shortName ?? name ?? tla ?? "TBD",
      code: tla ?? "",
      flag: crest ?? "",
      logo: crest ?? "",
      primaryColor: "#1E4BD8",
      secondaryColor: "#7C3AED",
    };
  }

  private mapMatch(raw: any): Match {
    const home = this.teamFromRaw(raw?.homeTeam);
    const away = this.teamFromRaw(raw?.awayTeam);
    return {
      id: String(raw?.id ?? Math.random()),
      stage: STAGE_FROM[raw?.stage] ?? "GROUP",
      status: statusFrom(raw?.status ?? "TIMED"),
      minute: raw?.minute ?? 0,
      kickoff: raw?.utcDate ?? new Date().toISOString(),
      home,
      away,
      score: {
        home: raw?.score?.fullTime?.home ?? 0,
        away: raw?.score?.fullTime?.away ?? 0,
        halftimeHome: raw?.score?.halfTime?.home ?? undefined,
        halftimeAway: raw?.score?.halfTime?.away ?? undefined,
        penaltiesHome: raw?.score?.penalties?.home ?? undefined,
        penaltiesAway: raw?.score?.penalties?.away ?? undefined,
      },
      venue: VENUES[0],
      competition: "FIFA World Cup 2026",
      events: [],
    };
  }

  async getLiveMatches(): Promise<Match[]> {
    const json = await this.fetchJson<{ matches: any[] }>(
      `/competitions/WC/matches?status=IN_PLAY,PAUSED`,
    );
    return (json.matches ?? []).map((m) => this.mapMatch(m));
  }

  async getUpcomingMatches(limit = 12): Promise<Match[]> {
    const json = await this.fetchJson<{ matches: any[] }>(
      `/competitions/WC/matches?status=TIMED,SCHEDULED`,
    );
    return (json.matches ?? []).slice(0, limit).map((m) => this.mapMatch(m));
  }

  async getFinishedMatches(limit = 12): Promise<Match[]> {
    const json = await this.fetchJson<{ matches: any[] }>(
      `/competitions/WC/matches?status=FINISHED`,
    );
    return (json.matches ?? []).slice(-limit).reverse().map((m) => this.mapMatch(m));
  }

  async getMatch(id: string): Promise<Match | null> {
    const json = await this.fetchJson<any>(`/matches/${id}`);
    return json ? this.mapMatch(json) : null;
  }

  async getGroups(): Promise<GroupTable[]> {
    return GROUP_TABLES;
  }
  async getBracket(): Promise<Bracket> {
    return buildBracket();
  }

  async getTopScorers(limit = 20): Promise<ScorerLeader[]> {
    const json = await this.fetchJson<{ scorers: any[] }>(`/competitions/WC/scorers?limit=${limit}`);
    return (json.scorers ?? []).map((s: any, i: number) => {
      const team = this.teamFromRaw(s?.team);
      return {
        rank: i + 1,
        player: {
          id: String(s?.player?.id ?? i),
          name: s?.player?.name ?? "Player",
          teamId: team.id,
          number: 0,
          position: "FW",
        },
        team,
        goals: s?.goals ?? 0,
        assists: s?.assists ?? 0,
        penalties: s?.penalties ?? 0,
        minutes: (s?.playedMatches ?? 0) * 90,
      } satisfies ScorerLeader;
    });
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
    // ONE matches call (partition by status client-side) + one scorers call —
    // keeps us well under the free tier's 10 req/min.
    const [matchesJson, scorers] = await Promise.all([
      this.fetchJson<{ matches: any[] }>(`/competitions/WC/matches`).catch(() => ({ matches: [] })),
      this.getTopScorers().catch(() => [] as ScorerLeader[]),
    ]);
    const all = (matchesJson.matches ?? []).map((m) => this.mapMatch(m));
    const live = all.filter((m) => m.status === "LIVE" || m.status === "HALFTIME" || m.status === "LIVE_2H");
    const finished = all.filter((m) => m.status === "FINISHED").slice(-16).reverse();
    const upcoming = all
      .filter((m) => m.status === "SCHEDULED")
      .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff))
      .slice(0, 12);
    const stage = all.length ? currentStageFromMatches(all) : "QUARTER_FINAL";
    return {
      tournament: { ...(await this.getTournament()), currentStage: stage },
      generatedAt: new Date().toISOString(),
      liveMatches: live,
      upcomingMatches: upcoming,
      finishedMatches: finished,
      groups: GROUP_TABLES,
      bracket: buildBracket(),
      topScorers: scorers,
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
