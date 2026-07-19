# DATA_MODEL.md — Football World Cup 2026 Live TV Platform

Data lead spec. Everything here is implementation-ready. File layout:

```
src/domain/types/*.ts          # interfaces below
src/domain/schemas/*.ts        # Zod runtime validation of raw provider payloads
src/domain/providers/*.ts      # DataProvider adapters (api-football, sportmonks, football-data)
lib/sim/*.ts                   # simulation engine (rng, model, tick, orchestrator, fixtures)
src/domain/seed/*.ts           # 2026 WC seed data (venues, groups, teams, bracket)
store/matchStore.ts            # Zustand + React Query hydration
```

All IDs are `number` to map 1:1 with API-Football (the primary live provider). Sim-generated entities use hashed numeric IDs so seed + live data share one type surface.

---

# PART 1 — DOMAIN MODEL (TypeScript interfaces)

## 1.0 Shared primitives & enums

```ts
export type ID = number;
export type ISODateTime = string;    // "2026-07-11T20:00:00+00:00"
export type UrlString = string;
export type HexColor = string;       // "#0A84FF"

// API-Football status.short — authoritative live status set
export type MatchStatusShort =
  | 'TBD' | 'NS'
  | '1H' | 'HT' | '2H' | 'ET' | 'BT' | 'P' | 'SUSP' | 'INT' | 'LIVE'
  | 'FT' | 'AET' | 'PEN'
  | 'PST' | 'CANC' | 'ABD' | 'AWD' | 'WO';

export const LIVE_STATUSES: MatchStatusShort[] =
  ['1H','HT','2H','ET','BT','P','SUSP','INT','LIVE'];
export const FINISHED_STATUSES: MatchStatusShort[] =
  ['FT','AET','PEN','AWD','WO'];

// Derived UI bucket
export type MatchPhase = 'scheduled' | 'live' | 'break' | 'finished';

export type StageRound =
  | 'Group Stage'
  | 'Round of 32' | 'Round of 16'
  | 'Quarter-finals' | 'Semi-finals'
  | '3rd Place Play-off' | 'Final';

// Short stage code used by the sim + date-window logic
export type StageCode = 'GROUP'|'R32'|'R16'|'QF'|'SF'|'3RD'|'FINAL'|'CONCLUDED';

export type GroupLetter =
  'A'|'B'|'C'|'D'|'E'|'F'|'G'|'H'|'I'|'J'|'K'|'L';   // 12 groups

export type Confederation = 'UEFA'|'CONMEBOL'|'CONCACAF'|'CAF'|'AFC'|'OFC';
export type PlayerPosition = 'Goalkeeper'|'Defender'|'Midfielder'|'Attacker';
export type Foot = 'Left'|'Right'|'Both';
```

**Derived-status helpers** (implement once, use everywhere):

```ts
export const toPhase = (s: MatchStatusShort): MatchPhase =>
  (['HT','BT'] as const).includes(s as any) ? 'break'
  : LIVE_STATUSES.includes(s) ? 'live'
  : FINISHED_STATUSES.includes(s) ? 'finished'
  : 'scheduled';

// display clock: `${elapsed}${extra ? '+'+extra : ''}'`  → "45+2'"
export const clockLabel = (elapsed: number|null, extra: number|null) =>
  elapsed == null ? '' : `${elapsed}${extra ? '+' + extra : ''}'`;
```

## 1.1 Tournament (root)

```ts
export interface Tournament {
  id: ID;                     // league.id (WC = 1)
  name: string;               // "FIFA World Cup"
  season: number;             // 2026
  edition: string;            // "Canada, Mexico & USA 2026"
  logo: UrlString;
  hostCountries: ('Canada'|'Mexico'|'USA')[];
  startDate: ISODateTime;     // 2026-06-11
  endDate: ISODateTime;       // 2026-07-19
  numTeams: 48;
  numGroups: 12;
  totalMatches: 104;
  currentStage: StageRound;   // drives global broadcast banner
  currentStageCode: StageCode;
  coverage: Coverage;
}

// Gate UI features off these (mirrors API-Football season.coverage booleans)
export interface Coverage {
  events: boolean; lineups: boolean; statisticsFixtures: boolean;
  statisticsPlayers: boolean; standings: boolean; players: boolean;
  topScorers: boolean; topAssists: boolean; topCards: boolean;
  injuries: boolean; predictions: boolean; odds: boolean;
}
```

## 1.2 Group

```ts
export interface Group {
  id: ID;
  tournamentId: ID;
  letter: GroupLetter;
  name: string;               // "Group A"
  teamIds: ID[];              // 4
  standings: StandingRow[];   // ordered, ranked
  qualified: {
    winnerTeamId?: ID;        // → R32
    runnerUpTeamId?: ID;      // → R32
    thirdTeamId?: ID;         // candidate for best-8-third-placed
  };
}
```

## 1.3 Team

```ts
export interface Team {
  id: ID;
  name: string;               // "Argentina"
  code: string;               // FIFA tri-code "ARG"
  iso2: string;               // "ar" — for flag rendering
  logo: UrlString;            // crest/flag, SVG preferred for 4K
  confederation: Confederation;
  founded?: number;
  colors: { primary: HexColor; secondary: HexColor; accent?: HexColor };
  coach?: Coach;
  groupLetter?: GroupLetter;
  fifaRank?: number;          // denormalized snapshot
  isHost: boolean;
}

export interface Coach {
  id: ID; name: string; nationality: string; photo?: UrlString;
}
```

## 1.4 Player

```ts
export interface Player {
  id: ID;
  name: string;
  firstname?: string; lastname?: string;
  number?: number;
  age?: number;
  birthDate?: ISODateTime;
  nationality: string;
  teamId: ID;                 // national team
  clubName?: string;          // domestic club, for graphics
  position: PlayerPosition;
  detailedPosition?: string;  // "CF","CDM","RB"
  foot?: Foot;
  heightCm?: number;
  weightKg?: number;
  photo: UrlString;           // headshot, transparent PNG ideal
  captain?: boolean;
  injured?: boolean;
}
```

## 1.5 Venue

```ts
export interface Venue {
  id: ID;
  slug: string;               // "nyj"
  name: string;               // FIFA sponsor-stripped: "New York New Jersey Stadium"
  sponsorName?: string;       // "MetLife Stadium" — tooltip only
  city: string;
  country: 'Canada'|'Mexico'|'USA';
  capacity?: number;
  surface?: 'grass'|'artificial turf';
  image?: UrlString;
  lat?: number; lng?: number;
  timezone: string;           // IANA "America/New_York"
  role?: 'OPENING'|'GROUP'|'R32'|'R16'|'QF'|'SEMI'|'3RD'|'FINAL';
}
```

## 1.6 Match / Fixture (core live entity)

```ts
export interface Match {
  id: ID;
  tournamentId: ID;
  stage: StageRound;
  stageCode: StageCode;
  groupLetter?: GroupLetter;        // group stage only
  round?: string;                   // "Group Stage - 1", "Round of 32"
  bracketSlot?: string;             // "QF3" — wires winner → next match

  kickoff: ISODateTime;             // UTC
  timezone: string;                 // venue tz for dual clock
  venueId?: ID;
  referee?: string;

  status: {
    short: MatchStatusShort;
    long: string;                   // "First Half", "Match Finished"
    elapsed: number | null;         // live minute; null pre-match
    extra: number | null;           // added/stoppage minutes
    phase: MatchPhase;              // derived via toPhase()
  };

  home: MatchSide;
  away: MatchSide;

  score: {
    halftime:  ScorePair;
    fulltime:  ScorePair;
    extratime: ScorePair;           // knockout only
    penalty:   ScorePair;           // shootout
    current:   ScorePair;           // live running score (convenience)
  };

  winnerTeamId?: ID | null;         // null = draw / undecided

  // hydrated on demand / via live polling
  events?: MatchEvent[];
  lineups?: [Lineup, Lineup];       // [home, away]
  statistics?: [MatchStatistics, MatchStatistics];
  playerStats?: MatchPlayerStats[];
  lastUpdated: ISODateTime;         // stale-data UI + React Query
}

export interface MatchSide {
  teamId: ID;
  team?: Team;                      // denormalized for render
  isWinner?: boolean | null;
  formation?: string;              // "4-3-3"
}

export interface ScorePair { home: number | null; away: number | null; }
```

## 1.7 MatchEvent

```ts
export type MatchEventType = 'Goal' | 'Card' | 'subst' | 'Var';
export type GoalDetail = 'Normal Goal'|'Own Goal'|'Penalty'|'Missed Penalty';
export type CardDetail = 'Yellow Card'|'Red Card'|'Second Yellow card';
export type VarDetail  = 'Goal cancelled'|'Penalty confirmed'|'Penalty cancelled'|'Card upgrade';

export interface MatchEvent {
  id: string;                       // synth: `${matchId}-${index}` (provider has no id)
  matchId: ID;
  time: { elapsed: number; extra: number | null };
  teamId: ID;
  type: MatchEventType;
  detail: GoalDetail | CardDetail | VarDetail | string;
  player: { id: ID; name: string };
  assist?: { id: ID | null; name: string | null };   // goal assist OR sub-in player
  comments?: string | null;
  // UI helpers (compute on ingest)
  icon: 'goal'|'own-goal'|'penalty'|'missed-pen'|'yellow'|'red'|'2nd-yellow'|'sub'|'var';
  isKeyMoment: boolean;             // goals / reds → fire broadcast graphic
}
```
Timeline order: ascending by `time.elapsed` then `time.extra`. "Latest events" ticker: reverse.

## 1.8 Lineup / Formation

```ts
export interface Lineup {
  teamId: ID;
  formation: string;                // "4-2-3-1"
  coach: { id: ID; name: string; photo?: UrlString };
  startXI: LineupPlayer[];          // 11
  substitutes: LineupPlayer[];
  colors?: { player: KitColors; goalkeeper: KitColors };
}

export interface KitColors { primary: HexColor; number: HexColor; border: HexColor; }

export interface LineupPlayer {
  id: ID;
  name: string;
  number: number;
  position: 'G'|'D'|'M'|'F';        // API-Football single-letter
  grid: string | null;             // "row:col" e.g. "1:1" GK, "4:2"
  coords?: { x: number; y: number };// 0..1 normalized (parse from grid)
  captain?: boolean;
  rating?: string | null;          // live "7.5"
}
```
**Grid → pitch mapping:** `grid` = `"row:col"`, row 1 = GK line increasing toward attack. `y = (row-1)/(maxRow-1)`; `x = (col-0.5)/colsInRow`. Mirror `x` for the away side. Fallback to formation-based layout when `grid` is null (pre-kickoff).

## 1.9 StandingRow

```ts
export interface StandingRow {
  rank: number;                     // within group
  teamId: ID;
  team?: Team;
  points: number;
  goalsDiff: number;
  group: string;                    // "Group A"
  form: string | null;              // "WDLWW" — animate per char
  status?: 'same'|'up'|'down'|null; // vs previous update
  description?: string | null;      // "Promotion - Round of 32"
  all:  StandingStatBlock;
  home: StandingStatBlock;
  away: StandingStatBlock;
  update: ISODateTime;
  // 2026 computed flags for badges
  qualifiedAs?: 'winner'|'runner-up'|'best-third'|null;
  isThirdPlace?: boolean;
}

export interface StandingStatBlock {
  played: number; win: number; draw: number; lose: number;
  goals: { for: number; against: number };
}
```

**2026 tie-break comparator** (within group): points → goal difference → goals scored → head-to-head (points, GD, goals among tied) → fair-play (fewest disciplinary pts) → drawing of lots.
**Best-8-third-placed comparator** (cross-group, top 8 of 12 → R32): points → GD → goals scored → fair-play → lots. For seed data, precompute qualifiers — do not compute at runtime.

## 1.10 MatchStatistics

```ts
export interface MatchStatistics {
  teamId: ID;
  stats: Record<StatType, number | string | null>;
}

export type StatType =
  | 'Shots on Goal' | 'Shots off Goal' | 'Total Shots'
  | 'Blocked Shots' | 'Shots insidebox' | 'Shots outsidebox'
  | 'Fouls' | 'Corner Kicks' | 'Offsides'
  | 'Ball Possession'            // "54%" string
  | 'Yellow Cards' | 'Red Cards'
  | 'Goalkeeper Saves'
  | 'Total passes' | 'Passes accurate'
  | 'Passes %'                   // "88%" string
  | 'expected_goals'             // "1.85" string
  | 'goals_prevented';
```
Parse `%` strings to numbers on ingest for head-to-head bars. Possession bar = split of both teams' values.

## 1.11 Per-match player stats

```ts
export interface MatchPlayerStats { teamId: ID; players: PlayerMatchLine[]; }

export interface PlayerMatchLine {
  playerId: ID; name: string; number: number; position: string;
  minutes: number | null;
  rating: string | null;              // "8.2"
  captain: boolean; substitute: boolean;
  goals: { total: number|null; assists: number|null; saves: number|null };
  shots: { total: number|null; on: number|null };
  passes: { total: number|null; key: number|null; accuracy: string|null };
  tackles: { total: number|null; blocks: number|null; interceptions: number|null };
  duels: { total: number|null; won: number|null };
  dribbles: { attempts: number|null; success: number|null };
  fouls: { drawn: number|null; committed: number|null };
  cards: { yellow: number; red: number };
  penalty: { won: number|null; scored: number|null; missed: number|null; saved: number|null };
}
```

## 1.12 Leaderboards (Golden Boot / Assists / Golden Glove)

```ts
export interface LeaderboardRow {
  rank: number;
  playerId: ID;
  player: { id: ID; name: string; photo: UrlString; nationality: string };
  teamId: ID;
  team: { id: ID; name: string; logo: UrlString };
  value: number;                 // goals | assists | cleanSheets | saves
  appearances: number;
  minutes: number;
  penalties?: number;            // scorers: goals from pens
  shotsOnTarget?: number;
}

export interface Leaderboards {
  topScorers: LeaderboardRow[];  // Golden Boot: goals ↓, assists ↓, minutes ↑
  topAssists: LeaderboardRow[];  // assists ↓
  topKeepers: LeaderboardRow[];  // Golden Glove: cleanSheets ↓, saves ↓, conceded ↑
  topCards?:  LeaderboardRow[];  // value = yellow (+ optional red weight)
}
```
Type aliases for clarity in components: `ScorerLeader = LeaderboardRow`, `AssistLeader = LeaderboardRow`, `GoalkeeperLeader = LeaderboardRow`.

## 1.13 NewsItem

```ts
export interface NewsItem {
  id: string;
  title: string;
  summary: string;               // ≤ ~200 chars for ticker
  body?: string;
  source: string;                // "FIFA","ESPN"
  url: UrlString;
  imageUrl?: UrlString;
  publishedAt: ISODateTime;
  category: 'match'|'transfer'|'injury'|'preview'|'result'|'general';
  relatedTeamIds?: ID[];
  relatedMatchId?: ID;
  priority: 'breaking'|'high'|'normal';  // 'breaking' → red ticker + chime
}
```

## 1.14 FIFA ranking row

```ts
export interface RankingRow {
  rank: number;
  previousRank: number;
  teamId: ID;
  team: { id: ID; name: string; code: string; logo: UrlString };
  confederation: Confederation;
  points: number;                // 1854.5
  previousPoints: number;
  change: number;                // rank delta → ▲▼ arrow
  updatedAt: ISODateTime;
}
```

## 1.15 Relationships (ER summary)

```
Tournament 1─┬─* Group        (12)
             ├─* Team         (48;  Team *─1 Group via groupLetter)
             ├─* Match        (104; Match *─1 Stage, *─0..1 Group, *─1 Venue)
             └─1 Leaderboards / RankingRow[] / NewsItem[]
Group 1─* StandingRow *─1 Team
Team  1─* Player      (squad ≤26)
Match 1─* MatchEvent  *─1 Team, *─1..2 Player
Match 1─2 Lineup      1─* LineupPlayer *─1 Player
Match 1─2 MatchStatistics *─1 Team
Match 1─* MatchPlayerStats
Venue 1─* Match
Knockout: Match.bracketSlot links winner → next Match (bracket tree)
```

---

# PART 2 — PROVIDER ADAPTER INTERFACE

One interface; three adapters. The render layer only ever sees the domain types above. Each adapter: fetch raw → Zod-validate → `map*()` transform → domain type.

```ts
export interface FixtureQuery {
  live?: boolean;
  date?: string;               // "YYYY-MM-DD"
  from?: string; to?: string;
  stage?: StageCode;
  next?: number; last?: number;
}

export interface DataProvider {
  readonly name: 'api-football' | 'sportmonks' | 'football-data';

  liveMatches(): Promise<Match[]>;                       // in-play only
  fixtures(q: FixtureQuery): Promise<Match[]>;           // schedule
  matchDetails(id: ID): Promise<Match>;                  // + events, lineups, stats, playerStats
  standings(): Promise<Group[]>;                         // 12 group tables
  topScorers(): Promise<Leaderboards>;                   // scorers + assists + keepers
  teams(): Promise<Team[]>;                              // 48 squads (Team.players via getSquad)
  news(): Promise<NewsItem[]>;                           // provider-agnostic / RSS fallback

  // optional richer fetches
  teamSquad?(teamId: ID): Promise<Player[]>;
  ranking?(): Promise<RankingRow[]>;
}
```

**Config / WC 2026 params per provider:**

| Provider | Base URL | Auth | WC selector |
|---|---|---|---|
| API-Football | `https://v3.football.api-sports.io` | `x-apisports-key` | `league=1&season=2026` |
| Sportmonks | `https://api.sportmonks.com/v3/football` | `?api_token=` or `Authorization` header | `league_id` for WC + `season_id` |
| Football-Data | `https://api.football-data.org/v4` | `X-Auth-Token` | `/competitions/WC` |

## 2.1 API-Football mapping (primary — sim mimics this shape)

- Envelope: `{ get, parameters, errors, results, paging, response[] }`. **Check `errors` even on HTTP 200** (quota/param errors land there with `response:[]`).
- `liveMatches`: `GET /fixtures?live=all` → filter `league.id===1`. `fixtures`: `GET /fixtures?league=1&season=2026&...`.
- `matchDetails`: `/fixtures?id=` + `/fixtures/events?fixture=` + `/fixtures/lineups?fixture=` + `/fixtures/statistics?fixture=`.
- `standings`: `GET /standings?league=1&season=2026` → `response[0].league.standings` is **array-of-arrays** (one inner array per group — top bug source). Each inner array → one `Group.standings`.
- `topScorers`: `/players/topscorers` + `/players/topassists`. `statistics` is an array — filter `league.id===1` (may not be `[0]`). Note US spelling `appearences`.
- Mapping notes: `status.short` → `status.short` directly + `toPhase()`; `goals` → `score.current`; `score.*` → breakdown. Events have no id → synthesize `${fixtureId}-${idx}`. `subst`: `player`=IN, `assist`=OUT. `grid` split on `:` → coords. Percentage stats are strings — strip `%`, `parseInt`. `colors` can be null pre-kickoff.

## 2.2 Sportmonks mapping

- Envelope: `{ data, pagination, rate_limit, ... }`. Rate limit is **per entity** (read `rate_limit.remaining`).
- Includes drive everything (no standalone events/stats endpoints). Match detail: `include=participants;scores;state;events.type;statistics.type;lineups.player;periods;venue`.
- `liveMatches`: `GET /livescores/inplay?include=participants;scores;state;periods;events`. `fixtures`: `/fixtures/between/{start}/{end}` or `/fixtures/date/{d}`. Cheap deltas: `/fixtures/latest`.
- **Status = `state.developer_name`** dictionary (`NS`,`INPLAY_1ST_HALF`,`HT`,`INPLAY_2ND_HALF`,`FT`,`AET`,`FT_PEN`,...) → `MatchStatusShort`. Map any `INPLAY_*`/`LIVE`/`HT` → live.
- **Home/away:** `participants.find(p => p.meta.location === 'home'|'away')` — never assume array order.
- **Live score:** `scores.filter(s => s.description === 'CURRENT')`, read `score.goals` per participant.
- **type_id resolution:** fetch `/core/types` once at boot → `Map<type_id,{name,code}>`. Events (14=GOAL,15=OWN_GOAL,16=PEN,18=SUBST,19=YELLOW,20=RED), stats, standing details, topscorers (208=goals,209=assists) all reference it.
- `standings`: `/standings/season/{id}` (or `/standings/live/leagues/{id}` during matches). W/D/L/GF/GA live in `details[]` keyed by `type_id` — flatten. Trend arrow ← `standing.result` (`up`/`down`/`equal`).
- `topScorers`: `/topscorers/seasons/{id}?include=player;participant;type&filters=topscorerTypes:208`.

## 2.3 Football-Data.org mapping (fallback / free tier)

- Envelope: flat `{ count, matches|standings|scorers }`. Auth `X-Auth-Token`. **10 req/min**, HTTP 429 on exceed. Read `X-Requests-Available-Minute` to self-throttle.
- **Free-tier limits critical for broadcast:** delayed scores, **no lineups/cards/subs**, **no match statistics**, unreliable `minute`. Use as a metadata/standings/scorers fallback only — the sim covers live richness.
- `liveMatches`: `GET /competitions/WC/matches?status=IN_PLAY,PAUSED`. `fixtures`: `/competitions/WC/matches?dateFrom&dateTo&stage&group`.
- Status enum: `SCHEDULED|TIMED|IN_PLAY|PAUSED|FINISHED|SUSPENDED|POSTPONED|CANCELLED|AWARDED` → map (`IN_PLAY`/`PAUSED`→live, `TIMED`/`SCHEDULED`→scheduled).
- Score: `score.fullTime/halfTime/extraTime/penalties` + `score.winner` (`HOME_TEAM|AWAY_TEAM|DRAW`) + `score.duration`. Teams: `homeTeam/awayTeam` object-level, but score node uses `home/away`.
- `standings`: `/competitions/WC/standings` → filter `type==='TOTAL'`; `group` = `GROUP_A..GROUP_L`. `form` = `"W,W,L,D,W"` (may be null).
- `topScorers`: `/competitions/WC/scorers?limit=` → `scorers[]` (goals, assists, penalties, playedMatches).
- `stage` strings: `GROUP_STAGE|LAST_32|LAST_16|QUARTER_FINALS|SEMI_FINALS|THIRD_PLACE|FINAL` → `StageRound`.

## 2.4 Ingest & polling (all providers)

- **Normalize** into Zustand/React-Query normalized cache keyed `entities.matches[id]`, `entities.teams[id]`. Store denormalized `team`/`player` snapshots only inside render-ready view models.
- **Cadence** (React Query `refetchInterval`, gate on live status): live matches 15–30s; events/stats/lineups for a live match 20–30s; standings/leaderboards 60–300s (invalidate on match finish); ranking/news 5–15min. `staleTime: Infinity` for finished fixtures/lineups.
- **Diff-driven animations:** each poll, diff `events[]` by id and `score.current` — new `Goal`/`Red` where `isKeyMoment` fires the broadcast graphic. Diff standings `rank`/`points` → FLIP row reorder.
- **Gotchas:** `elapsed` freezes at 45/90 during HT/FT — trust `status.short`, not the minute. `statistics`/`lineups` appear ~20–40min pre-kickoff.

---

# PART 3 — LIVE MATCH SIMULATION ENGINE

The sim is the primary content source for 24/7 broadcast (providers optional/fallback). It emits domain-typed `Match` + `MatchEvent` so the render layer is provider-agnostic. Output shape mirrors API-Football so a later real-data swap is 1:1.

Files: `lib/sim/rng.ts`, `model.ts`, `tick.ts`, `orchestrator.ts`, `fixtures.ts`.

## 3.1 Sim state types

```ts
type SimStatus = 'UPCOMING'|'LIVE'|'HT'|'FINISHED';

interface TeamStrength {
  id: ID;
  attack: number;       // 0.60–0.95
  defense: number;      // 0.60–0.95
  tempo: number;        // 0.85–1.15 (event frequency)
  discipline: number;   // 0.80–1.20 (card propensity; higher = dirtier)
  fifaRank: number;
}

interface SimMatchState {
  id: ID;
  stageCode: StageCode;
  home: ID; away: ID;
  status: SimStatus;
  minute: number;            // 0..90(+ET)
  addedTime: number;         // stoppage per half
  kickoffAt: number;         // epoch ms (scheduled)
  clockStartedAt: number;    // epoch ms of minute 0 (wall clock)
  htStartedAt?: number;
  finishedAt?: number;
  score: [number, number];
  stats: SimStats;
  events: MatchEvent[];      // append-only, domain type
  momentum: number;          // -100 (away) .. 0 .. +100 (home)
  manDown: [boolean, boolean];
  seed: number;              // deterministic RNG seed = hash(matchId)
}

interface SimStats {
  possession: [number, number];    // sums to 100
  shots: [number, number];
  shotsOnTarget: [number, number];
  corners: [number, number];
  fouls: [number, number];
  yellow: [number, number];
  red: [number, number];
  offsides: [number, number];
  xG: [number, number];            // 2dp
}
```

## 3.2 Deterministic RNG (replayable — OBS/refresh-safe)

Never `Math.random()`. State must be reconstructable from `{seed, minute}` so a page refresh or reconnecting OBS scene shows identical history, and a server restart replays ticks `0..minute` to rebuild `events`/`stats` exactly (only `{seed, kickoffAt, clockStartedAt, status, finalScore}` need persisting).

```ts
function mulberry32(seed: number) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Per-minute stream
function rngFor(m: SimMatchState, minute: number) {
  return mulberry32((m.seed ^ Math.imul(minute + 1, 2654435761)) >>> 0);
}
```

## 3.3 Per-minute probability model

**Base rates** (per team per minute, calibrated to real match averages):

| Event | Real total/match | per-team per-min base p |
|---|---|---|
| Shot | ~25 | 0.135 |
| Shot on target (given shot) | ~35% | conditional 0.35 |
| Goal (given SoT) | xG-driven | see 3.4 |
| Corner | ~10 | 0.055 |
| Foul | ~22 | 0.120 |
| Yellow | ~3.7 | 0.020 |
| Red | ~0.22 | 0.0012 |
| Offside | ~4 | 0.022 |
| Sub | ≤5/team | phase-gated |
| VAR/injury | ~1–2 | 0.006 |

**Strength- and context-adjusted attack intensity:**

```ts
function attackIntensity(A: TeamStrength, B: TeamStrength, m: SimMatchState, side: 0|1) {
  const base   = 0.135;
  const power  = A.attack / B.defense;                 // ~0.7–1.6
  const tempo  = A.tempo;
  const mom    = 1 + (momentumFor(m, side) / 100) * 0.45;
  const fatigue= fatigueCurve(m.minute);
  const state  = gameStateMod(m, side);
  const posShare = m.stats.possession[side] / 50;
  const manDown  = m.manDown[side] ? 0.78 : m.manDown[side===0?1:0] ? 1.15 : 1;
  return clamp(base*power*tempo*mom*fatigue*state*posShare*manDown, 0, 0.6);
}

function fatigueCurve(min: number) {                    // late game opens up
  if (min < 15) return 0.85;                            // cagey opening
  if (min < 30) return 0.95;
  if (min < 60) return 1.0;
  if (min < 75) return 1.08;
  return 1.18;                                          // 75'+ chaos
}
function gameStateMod(m: SimMatchState, side: 0|1) {    // trailing pushes
  const diff = m.score[side] - m.score[side===0?1:0];
  if (diff <= -2) return 1.35;
  if (diff === -1) return 1.18;
  if (diff ===  1) return 0.90;
  if (diff >=  2) return 0.80;
  return 1.0;
}
```

## 3.4 xG-driven goal resolution (realism core)

Model each shot's xG, then convert — keeps stats internally consistent (xG ≈ goals over time, with realistic over/under-performance).

```ts
function resolveShot(rng, A, B, m, side): { ev: MatchEvent; goal: boolean } {
  let xg = betaShot(rng, A.attack / B.defense);         // 0.02–0.85, mode ~0.07
  if (rng() < 0.06) xg = 0.76;                          // ~6% big chance / penalty
  m.stats.shots[side]++;
  m.stats.xG[side] = round2(m.stats.xG[side] + xg);

  const onTargetP = clamp(0.28 + xg*0.55, 0.15, 0.9);
  const onTarget  = rng() < onTargetP;
  if (onTarget) m.stats.shotsOnTarget[side]++;

  if (onTarget) {
    const goalP = clamp(xg * (1.15 - (B.defense - 0.6)), 0.02, 0.95);
    if (rng() < goalP) return { ev: makeGoal(m, side, xg), goal: true };
  }
  return { ev: makeShotEvent(m, side, xg, onTarget), goal: false };
}

function betaShot(rng, quality: number) {               // skew toward low xG
  const base = Math.pow(rng(), 3.2) * 0.7;
  return clamp(base * quality + 0.02, 0.02, 0.85);
}
```
- **Corner → shot chaining:** on a blocked/off-target shot, ~22% follow-up corner; on a corner, ~35% follow-up shot with slightly elevated xG (set-piece).
- **Penalty:** the 6% big-chance branch produces a `Penalty` goal detail or `Missed Penalty` (conversion ~76%).

## 3.5 Cards, subs, possession, momentum

```ts
// Cards — foul first, then escalate
function maybeCard(rng, A, m, side): MatchEvent | null {
  if (rng() >= 0.12 * A.discipline * gameStateMod(m, side)) return null;
  m.stats.fouls[side]++;
  const r = rng();
  const yellowP = 0.16 * A.discipline * (m.minute > 70 ? 1.4 : 1);
  const redP    = 0.010 * A.discipline;
  if (r < redP) { m.stats.red[side]++; m.manDown[side] = true; return card('Red Card', side, m); }
  if (r < redP + yellowP) {
    if (secondYellowEligible(m, side) && rng() < 0.15) {
      m.stats.yellow[side]++; m.stats.red[side]++; m.manDown[side] = true;
      return card('Second Yellow card', side, m);
    }
    m.stats.yellow[side]++; return card('Yellow Card', side, m);
  }
  return foulEvent(m, side);
}

// Subs — max 5, windows at 46' and 60–80'
function maybeSub(rng, m, side): MatchEvent | null {
  if (subsUsed(m, side) >= 5) return null;
  const p = m.minute === 46 ? 0.35
          : (m.minute >= 60 && m.minute <= 80) ? 0.14
          : m.minute > 80 ? 0.06 : 0.02;
  return rng() < p ? makeSub(m, side, rng) : null;      // player=IN, assist=OUT
}

// Possession — mean-reverting random walk toward strength-set target
function updatePossession(rng, A, B, m) {
  const target = 50 * (A.tempo*A.attack) / (A.tempo*A.attack + B.tempo*B.attack);
  const cur = m.stats.possession[0];
  const drift = (target - cur) * 0.08;
  const noise = (rng() - 0.5) * 3.2;
  const md = m.manDown[0] ? -1.5 : m.manDown[1] ? 1.5 : 0;
  const next = clamp(cur + drift + noise + md, 25, 75);
  m.stats.possession = [round1(next), round1(100 - next)];
}

// Momentum — EMA of attacking impulses, decays each minute; drives the on-screen wave
function updateMomentum(m, ev?: MatchEvent) {
  let impulse = 0;
  switch (ev?.icon) {
    case 'goal': case 'penalty': impulse = 55; break;
    case 'red': impulse = -40; break;   // for carded side
    default:
      if (ev?.type === 'subst') impulse = 4;
      else if (ev && (ev as any).sot) impulse = 14;
      else if (ev && (ev as any).shot) impulse = 6;
      else if (ev && (ev as any).corner) impulse = 8;
  }
  const signed = ev?.teamId === m.home ? impulse : ev?.teamId === m.away ? -impulse : 0;
  m.momentum = clamp(m.momentum * 0.90 + signed, -100, 100);
}
```

## 3.6 Minute tick + half/full time + knockout resolution

```ts
function tickMinute(m: SimMatchState) {
  const rng = rngFor(m, m.minute);
  const A = strength(m.home), B = strength(m.away);
  updatePossession(rng, A, B, m);

  for (const side of [0,1] as const) {
    const [att, def] = side === 0 ? [A,B] : [B,A];
    if (rng() < attackIntensity(att, def, m, side)) {
      const { ev, goal } = resolveShot(rng, att, def, m, side);
      pushEvent(m, ev); updateMomentum(m, ev);
      if (goal) applyScore(m, side, ev);
      else if (rng() < 0.22) { m.stats.corners[side]++; const c = cornerEvent(m,side); pushEvent(m,c); updateMomentum(m,c); }
    }
    const card = maybeCard(rng, att, m, side);
    if (card) { pushEvent(m, card); updateMomentum(m, card); }
    const sub = maybeSub(rng, m, side);
    if (sub) pushEvent(m, sub);
    if (rng() < 0.022 * att.tempo) { m.stats.offsides[side]++; pushEvent(m, offsideEvent(m, side)); }
  }
  updateMomentum(m);                                    // decay on quiet minutes
  if (rng() < 0.006) pushEvent(m, varEvent(m));

  m.minute++;
  handleHalfAndFullTime(m);
}

function handleHalfAndFullTime(m: SimMatchState) {
  if (m.minute === 45 && m.status === 'LIVE') {
    m.addedTime = 1 + Math.floor(rngFor(m, 450)() * 4);  // +1..+4
    m.status = 'HT'; m.htStartedAt = Date.now();
    pushEvent(m, halfTimeEvent(m));
  }
  if (m.minute === 90) m.addedTime = 3 + Math.floor(rngFor(m, 900)() * 6); // +3..+8
  if (m.minute >= 90 + m.addedTime) finalizeMatch(m);
}

function finalizeMatch(m: SimMatchState) {
  if (m.stageCode !== 'GROUP' && m.score[0] === m.score[1]) {
    playExtraTime(m);                                   // 2×15', intensity ~0.75, high fatigue
    if (m.score[0] === m.score[1]) {
      const pens = shootout(rngFor(m, 1200), strength(m.home), strength(m.away));
      m.penalty = pens;                                 // add to score.penalty
    }
  }
  m.status = 'FINISHED'; m.finishedAt = Date.now();
  pushEvent(m, fullTimeEvent(m));
}

function shootout(rng, A, B): [number, number] {
  let a=0,b=0,round=0; const conv = (t)=> 0.75 + (t.attack-0.6)*0.3;   // 0.75–0.86
  while (true) {
    if (round < 5) { if (rng()<conv(A)) a++; if (rng()<conv(B)) b++; }
    else { const ha=rng()<conv(A), hb=rng()<conv(B); a+=+ha; b+=+hb; if (ha!==hb) break; }
    round++;
    if (round>=5 && a!==b) break;
  }
  return [a,b];
}
```

## 3.7 24/7 orchestration

**Goals:** always keep 6–10 LIVE, 8–12 UPCOMING (next ~2h), FINISHED rolling ~3h window. Compressed clock so ~30 real min per match.

```ts
const SIM = {
  MINUTE_MS: 20_000,          // 1 football-min = 20 real s
  STAGGER_MS: 4 * 60_000,     // kickoff cadence
  LIVE_TARGET: 8,
  UPCOMING_TARGET: 10,
  FINISHED_KEEP_MS: 3 * 3600_000,
};
const currentMinute = (m, now) => Math.floor((now - m.clockStartedAt) / SIM.MINUTE_MS);
```

```ts
function orchestrate(store, now = Date.now()) {
  // 1. UPCOMING → LIVE at kickoff
  for (const m of store.upcoming()) if (now >= m.kickoffAt) startMatch(m, now);
  // 2. advance LIVE to wall-clock minute (catch-up safe, idempotent)
  for (const m of store.live()) {
    const target = currentMinute(m, now);
    while (m.minute < target && m.status !== 'FINISHED') tickMinute(m);
    if (m.status === 'HT' && now - m.htStartedAt > SIM.MINUTE_MS * 2) resumeSecondHalf(m);
  }
  // 3. retire old FINISHED
  store.finished().filter(m => now - m.finishedAt > SIM.FINISHED_KEEP_MS).forEach(store.archive);
  // 4. keep supply healthy
  balanceSupply(store, now);
}

function balanceSupply(store, now) {
  const live = store.live().length;
  const upcoming = store.upcoming().filter(m => m.kickoffAt - now < 2*3600_000).length;
  if (live < SIM.LIVE_TARGET)
    store.upcoming().sort((a,b)=>a.kickoffAt-b.kickoffAt)
         .slice(0, SIM.LIVE_TARGET - live)
         .forEach(m => { m.kickoffAt = now; startMatch(m, now); });
  if (upcoming < SIM.UPCOMING_TARGET)
    appendFixtures(store, SIM.UPCOMING_TARGET - upcoming, now);
}
```

**Where it runs (Next.js 15):** single authoritative scheduler on the server — a standalone Node worker or `setInterval(orchestrate, 5000)` bootstrapped once via a global singleton (survive HMR; never per-request/serverless). Persist minimal `{matchId, seed, kickoffAt, clockStartedAt, stageCode, status, finalScore, penalty}` to Redis/Postgres; everything else derives by replaying seeded ticks. Deliver via `GET /api/matches` snapshot + SSE `/api/stream` deltas (1–5s) → React Query + Zustand. One browser source, no polling storms.

**Fixture supply:** seed the 104-match WC schedule (Part 4). When it nears exhaustion, regenerate with fresh seeds + re-drawn groups so the stream never ends; advance a "tournament day" label for realism.

## 3.8 Sanity invariants (assert in dev)

- `shotsOnTarget ≤ shots`; `goals ≤ shotsOnTarget`; `possession[0]+possession[1] === 100`.
- Over many sims: mean goals/match ≈ 2.7–2.9; xG↔actual r > 0.9; reds ≈ 0.2/match; subs ≤ 5/team.

## 3.9 Broadcast hooks (typed event bus)

- `Goal`/`Penalty` → full-screen goal graphic (GSAP/Framer), score flip, R3F stadium pulse/confetti.
- `momentum` → animated wave bar, `requestAnimationFrame` lerp toward target (never snap).
- `minute` tick → clock ticker + live-table recompute.
- `Red`/penalty → alert lower-third.
- Priority queue big animations, min 6s spacing so two simultaneous goals don't collide.

---

# PART 4 — 2026 WORLD CUP SEED DATA

Grounded facts: hosts USA (11 cities)/Canada (2)/Mexico (3); 48 teams; 12 groups A–L of 4; 104 matches; opens 2026-06-11 (Estadio Azteca), final 2026-07-19 (New York New Jersey Stadium). Group stage Jun 11–27; R32 Jun 28–Jul 3; R16 Jul 4–7; QF Jul 9–11; SF Jul 14–15; 3rd place Jul 18; Final Jul 19. FIFA strips stadium sponsor names during the tournament.

## 4.1 Stage-window function (auto-advances the whole UI)

```ts
export function currentStage(now = new Date()): StageCode {
  const d = now.toISOString().slice(0,10);
  if (d < '2026-06-28') return 'GROUP';
  if (d <= '2026-07-03') return 'R32';
  if (d <= '2026-07-07') return 'R16';
  if (d <= '2026-07-11') return 'QF';    // ← today 2026-07-11
  if (d <= '2026-07-15') return 'SF';
  if (d <= '2026-07-18') return '3RD';
  if (d <= '2026-07-19') return 'FINAL';
  return 'CONCLUDED';
}
```
**Today (2026-07-11) = QUARTER-FINALS, final QF day.** Broadcast banner: `QUARTER-FINALS · MATCHDAY`. Countdown widget target: SF1 kickoff 2026-07-14.

## 4.2 Venues (`seed/venues.ts`)

16 venues, FIFA `name` (sponsor-stripped) + `sponsorName` tooltip, IANA tz for dual clock.

```ts
export const VENUES: Venue[] = [
  { id:1,  slug:'nyj', name:'New York New Jersey Stadium', sponsorName:'MetLife Stadium',        city:'East Rutherford', country:'USA',    capacity:82500, timezone:'America/New_York',    role:'FINAL' },
  { id:2,  slug:'dal', name:'Dallas Stadium',              sponsorName:'AT&T Stadium',           city:'Arlington',       country:'USA',    capacity:94000, timezone:'America/Chicago',     role:'SEMI' },
  { id:3,  slug:'atl', name:'Atlanta Stadium',             sponsorName:'Mercedes-Benz Stadium',  city:'Atlanta',         country:'USA',    capacity:71000, timezone:'America/New_York',    role:'SEMI' },
  { id:4,  slug:'lax', name:'Los Angeles Stadium',         sponsorName:'SoFi Stadium',           city:'Inglewood',       country:'USA',    capacity:70240, timezone:'America/Los_Angeles', role:'QF' },
  { id:5,  slug:'mia', name:'Miami Stadium',               sponsorName:'Hard Rock Stadium',      city:'Miami Gardens',   country:'USA',    capacity:65326, timezone:'America/New_York',    role:'3RD' },
  { id:6,  slug:'mex', name:'Mexico City Stadium',         sponsorName:'Estadio Azteca',         city:'Mexico City',     country:'Mexico', capacity:87000, timezone:'America/Mexico_City',  role:'OPENING' },
  { id:7,  slug:'kan', name:'Kansas City Stadium',         sponsorName:'Arrowhead Stadium',      city:'Kansas City',     country:'USA',    capacity:76416, timezone:'America/Chicago',     role:'QF' },
  { id:8,  slug:'sfo', name:'San Francisco Bay Area Stadium', sponsorName:"Levi's Stadium",      city:'Santa Clara',     country:'USA',    capacity:70909, timezone:'America/Los_Angeles', role:'GROUP' },
  { id:9,  slug:'sea', name:'Seattle Stadium',             sponsorName:'Lumen Field',            city:'Seattle',         country:'USA',    capacity:69000, timezone:'America/Los_Angeles', role:'GROUP' },
  { id:10, slug:'bos', name:'Boston Stadium',              sponsorName:'Gillette Stadium',       city:'Foxborough',      country:'USA',    capacity:65878, timezone:'America/New_York',    role:'QF' },
  { id:11, slug:'phi', name:'Philadelphia Stadium',        sponsorName:'Lincoln Financial Field',city:'Philadelphia',    country:'USA',    capacity:69796, timezone:'America/New_York',    role:'R16' },
  { id:12, slug:'hou', name:'Houston Stadium',             sponsorName:'NRG Stadium',            city:'Houston',         country:'USA',    capacity:72220, timezone:'America/Chicago',     role:'R16' },
  { id:13, slug:'gua', name:'Guadalajara Stadium',         sponsorName:'Estadio Akron',          city:'Guadalajara',     country:'Mexico', capacity:48071, timezone:'America/Mexico_City',  role:'GROUP' },
  { id:14, slug:'mon', name:'Monterrey Stadium',           sponsorName:'Estadio BBVA',           city:'Monterrey',       country:'Mexico', capacity:53500, timezone:'America/Monterrey',    role:'GROUP' },
  { id:15, slug:'tor', name:'Toronto Stadium',             sponsorName:'BMO Field',              city:'Toronto',         country:'Canada', capacity:45000, timezone:'America/Toronto',      role:'GROUP' },
  { id:16, slug:'van', name:'Vancouver Stadium',           sponsorName:'BC Place',               city:'Vancouver',       country:'Canada', capacity:54500, timezone:'America/Vancouver',    role:'R16' },
];
```

## 4.3 48-team pool + 12 groups (`seed/groups.ts`)

Each nation unique across all 48. Hosts pre-seeded: Mexico→A, Canada→B, USA→D (draw convention). `pot` reflects FIFA-rank tiering for plausible strength assignment.

```ts
// Team seed shape: { id, name, code, iso2, confederation, pot, groupLetter, isHost }
export const GROUPS: Record<GroupLetter, string[]> = {
  A: ['Mexico',      'Croatia',     'Ecuador',      'Uzbekistan'],   // host MEX
  B: ['Canada',      'Belgium',     'Egypt',        'Jordan'],       // host CAN
  C: ['Argentina',   'Norway',      'Australia',    'Ivory Coast'],
  D: ['USA',         'Netherlands', 'Paraguay',     'New Zealand'],  // host USA
  E: ['Spain',       'Switzerland', 'South Korea',  'Saudi Arabia'],
  F: ['France',      'Senegal',     'Japan',        'Curaçao'],
  G: ['Brazil',      'Morocco',     'Scotland',     'Qatar'],
  H: ['Portugal',    'Colombia',    'Iran',         'Panama'],
  I: ['England',     'Uruguay',     'Ghana',        'Haiti'],
  J: ['Germany',     'Austria',     'Tunisia',      'Cape Verde'],
  K: ['Italy',       'Denmark',     'South Africa', 'Costa Rica'],
  L: ['Poland',      'Colombia'/*→*/, ...] // see canonical assignment below
};
```

**Canonical 48 (unique) — Pot 1 seeds strong `attack/defense`, Pot 4 weaker:**

```ts
export const TEAM_POOL = [
  // code, iso2, confed, pot
  ['ARG','ar','CONMEBOL',1],['BRA','br','CONMEBOL',1],['FRA','fr','UEFA',1],['ENG','gb-eng','UEFA',1],
  ['ESP','es','UEFA',1],['POR','pt','UEFA',1],['GER','de','UEFA',1],['NED','nl','UEFA',1],
  ['USA','us','CONCACAF',1],['MEX','mx','CONCACAF',1],['CAN','ca','CONCACAF',1],['BEL','be','UEFA',1],
  ['ITA','it','UEFA',2],['CRO','hr','UEFA',2],['URU','uy','CONMEBOL',2],['COL','co','CONMEBOL',2],
  ['NOR','no','UEFA',2],['MAR','ma','CAF',2],['JPN','jp','AFC',2],['KOR','kr','AFC',2],
  ['SEN','sn','CAF',2],['SUI','ch','UEFA',2],['DEN','dk','UEFA',2],['AUT','at','UEFA',2],
  ['POL','pl','UEFA',3],['ECU','ec','CONMEBOL',3],['PAR','py','CONMEBOL',3],['AUS','au','AFC',3],
  ['IRN','ir','AFC',3],['TUN','tn','CAF',3],['EGY','eg','CAF',3],['GHA','gh','CAF',3],
  ['CIV','ci','CAF',3],['RSA','za','CAF',3],['SCO','gb-sct','UEFA',3],['CRC','cr','CONCACAF',3],
  ['CPV','cv','CAF',4],['KSA','sa','AFC',4],['QAT','qa','AFC',4],['UZB','uz','AFC',4],
  ['JOR','jo','AFC',4],['NZL','nz','OFC',4],['PAN','pa','CONCACAF',4],['HAI','ht','CONCACAF',4],
  ['CUW','cw','CONCACAF',4],['CMR','cm','CAF',4],['NGA','ng','CAF',4],['GRE','gr','UEFA',4],
];
// pot → strength: 1 → attack/defense 0.85–0.95, 2 → 0.78–0.88, 3 → 0.70–0.80, 4 → 0.60–0.72
```
> Implementation: define the 12 groups strictly from unique pool codes (fix the placeholder L row above to `['Poland','Greece','Nigeria','Cameroon']` and ensure no code repeats). Assign `TeamStrength` by pot band + small deterministic jitter from `hash(code)`.

## 4.4 Late-knockout bracket (plausible, consistent — QF live today)

Left half = "Blue" route, right half = "Gold" route. Two QFs already played Jul 9; QF3 live now, QF4 kicks off tonight.

```ts
export const BRACKET = {
  quarterFinals: [
    { id:'QF1', date:'2026-07-09', venue:'lax', status:'FT',       home:{team:'Argentina',score:2}, away:{team:'Spain',score:1} },
    { id:'QF2', date:'2026-07-09', venue:'kan', status:'PEN',      home:{team:'France',score:0,pen:4}, away:{team:'Brazil',score:0,pen:2} },
    { id:'QF3', date:'2026-07-11', venue:'bos', status:'LIVE', minute:67, home:{team:'England',score:1}, away:{team:'Portugal',score:1} },
    { id:'QF4', date:'2026-07-11', venue:'lax', status:'NS', kickoff:'2026-07-11T20:00:00-04:00', home:{team:'Netherlands'}, away:{team:'Morocco'} },
  ],
  semiFinals: [
    { id:'SF1', date:'2026-07-14', venue:'dal', home:'W-QF1', away:'W-QF2', note:'Argentina vs France' },
    { id:'SF2', date:'2026-07-15', venue:'atl', home:'W-QF3', away:'W-QF4' },
  ],
  thirdPlace: { id:'3P',  date:'2026-07-18', venue:'mia', home:'L-SF1', away:'L-SF2' },
  final:      { id:'FIN', date:'2026-07-19', venue:'nyj', home:'W-SF1', away:'W-SF2' },
};
```

**Bracket flow for the broadcast graphic:**
- QF1 ARG 2–1 ESP (FT) → SF1
- QF2 FRA 0–0 BRA (FRA win 4–2 pens) → SF1
- QF3 ENG 1–1 POR — LIVE 67' (today) → SF2
- QF4 NED v MAR — 20:00 ET kickoff (today) → SF2
- SF1 ARG v FRA — Jul 14, Dallas · SF2 W-QF3 v W-QF4 — Jul 15, Atlanta
- 3rd place Jul 18, Miami · Final Jul 19, New York New Jersey Stadium

## 4.5 Seed → sim wiring

- All group standings are **precomputed as complete** (group stage over on today's date) — do not recompute the best-8-thirds at runtime; store final tables + `qualifiedAs` flags.
- QF3 seeded as a live `SimMatchState` with `clockStartedAt = now - 67*MINUTE_MS`, `seed = hash('QF3')` → orchestrator replays ticks 0–67 to reconstruct events/stats deterministically.
- QF4 seeded UPCOMING with `kickoffAt` = tonight; orchestrator promotes it at kickoff.
- Store all kickoffs as UTC ISO + venue `tz`; render dual clock (venue-local + viewer-local).
- Status enum for seed matches maps directly to `MatchStatusShort` (`NS`,`LIVE`(→`1H`/`2H`),`HT`,`FT`,`AET`,`PEN`).

---

## Key implementation reminders

1. One domain type surface: sim output and provider output both map into the same `Match`/`MatchEvent` — swapping to real API-Football later is a pure adapter change.
2. Zod-validate every raw provider payload before mapping; isolate provider quirks (nested standings arrays, string percentages, null grids/colors, no event ids) in the `map*()` layer.
3. Sim state is fully reconstructable from `{seed, minute}` — persist minimal state, replay ticks. This is what makes it OBS/refresh/restart-safe.
4. Everything auto-advances off `currentStage(now)` + the orchestrator's supply balancer, so the stream always shows a healthy live/upcoming/finished mix with zero manual intervention.
