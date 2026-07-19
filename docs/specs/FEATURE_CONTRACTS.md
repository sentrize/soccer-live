# FEATURE_CONTRACTS.md — broadcast feature components & scenes (Wave 2)

Depends on: atoms in `@/components/ui` (see BUILD_CONTRACTS.md), types in `@/lib/types`, data hooks in `@/lib/data/hooks`, store in `@/lib/store`, design-system classes in `globals.css`.

All components are client components. Presentational components receive data via PROPS (no fetching). Scenes MAY use data hooks directly.

## Feature components — `src/components/broadcast/`

```ts
BroadcastHeader({ tournament: Tournament, liveCount: number })
// Top bar (h=96, title-safe). Left: tournament logo + "FOOTBALL WORLD CUP LIVE" (font-display). Center: current stage banner ("QUARTER-FINALS"). Right: LiveBadge + WorldClock (UTC) + date. Glass underlay.

BottomTicker({ news: NewsItem[], liveMatches: Match[] })
// h=72. Infinite-scrolling marquee (duplicate content, animate-ticker or GSAP). Interleaves breaking news (colored by category) and live scores. Bounded content.

Scorebug({ match: Match, className?: string })
// Compact horizontal score bar: home flag+code, big score (font-stat), away code+flag, minute/LIVE chip, competition. Glass.

LiveMatchCard({ match: Match, featured?: boolean })
// The full card from purpose.txt: home/away flags + crests + names, big current score, match timer, competition, venue, possession bar, shots, shots on target, corners, yellow/red cards, xG, formation strings, momentum graph, live commentary summary, animated goal indicator (glow when match.justScored). featured = larger hero layout. Use atoms (PossessionBar, MomentumGraph, AnimatedNumber, StatBar, Flag, TeamCrest, LiveBadge).

MiniMatchRow({ match: Match })
// One-line fixture/result row: time or score, both teams, status. For lists (today's matches, finished).

GroupTableCard({ group: GroupTable })
// One group: header "GROUP X", columns P W D L GF GA GD PTS + form dots + qual badge; animated rows (framer layout). tabular numerals. Highlight top 2 (qualified).

BracketView({ bracket: Bracket })
// Knockout tree: R16→QF→SF→Final (+3rd place). Each tie shows both teams (flag+code) + scores/pens, winner highlighted gold, LIVE ties pulse. Connector lines. Fits the stage.

TopScorersPanel({ scorers: ScorerLeader[], title?: string, limit?: number })
// Golden Boot leaderboard: rank, player photo/flag, name, team, goals (big), assists. Gold accent for #1.

AssistsPanel({ assists: AssistLeader[] })  GoalkeepersPanel({ keepers: GoalkeeperLeader[] })  PlayerRatingsPanel({ players: PlayerRatingLeader[] })
// Analogous leaderboards.

StatsSpotlight({ match: Match })
// Big live-stats view for one match: large possession donut/bar, shots/SoT/corners/fouls comparison bars, xG comparison, momentum graph, cards. Cinematic.

TeamComparison({ home: Team, away: Team, homeStats?: any, awayStats?: any })
// VS compare screen: two team columns with flags/crests/colors washing in from edges, FIFA rank, coach, form, key metrics face-to-face.

MatchPrediction({ match: Match })
// Win/Draw/Win probability bars (derive from team strengths/fifa rank or xG), predicted score, key.

VenueCard({ venue: Venue, weather?: StadiumWeather })
// Venue name, city/country, capacity, role, weather chip.

PlayerSpotlight({ player: Player, team: Team, goals?: number, assists?: number })
// Featured player hero: large name, number, position, team flag, season stats.

CountdownPanel({ target: string, label: string })      NewsPanel({ news: NewsItem[] })      RankingsPanel({ rankings: RankingRow[] })
// Countdown to next match; news list; FIFA ranking list.

GoalOverlay()
// SELF-CONTAINED client component (reads useStore(s=>s.goal)). Full-stage celebration overlay when a goal fires: giant "GOAL!" (font-display, neon-gold), scorer + minute, team colors, animated in/out (framer AnimatePresence). Auto-clears via store. Layers above everything.
```

## Scenes — `src/components/scenes/`

Each scene is a client component filling the CONTENT BAND (between header h=96 and ticker h=72) of the 1920×1080 stage. Scenes use data hooks (useLiveMatches, useGroups, useBracket, useTopScorers, useUpcoming, useFinished, useTeams, useVenues, useRankings, useNews, useSnapshot) and compose feature components + atoms. Rich layout, generous spacing, title-safe. Use StaggerReveal for entrance.

One file per scene, default export, named `<Name>Scene`:
- `global-dashboard` → GlobalDashboardScene: the signature multi-panel layout — left panel (group table / today's schedule / countdown), center (featured LiveMatchCard + scorebug strip), right panel (top scorers / possession leaders). The "everything at once" hero scene.
- `live-match` → LiveMatchScene: one featured LiveMatchCard (featured) big + StatsSpotlight side.
- `multi-live` → MultiLiveScene: grid of Scorebug/LiveMatchCard for all live matches.
- `todays-matches` → TodaysMatchesScene: today's fixtures + finished results (MiniMatchRow lists).
- `group-tables` → GroupTablesScene: 4 GroupTableCards in a grid (rotate which 4 by time if 12 groups).
- `bracket` → BracketScene: BracketView.
- `top-scorers` → TopScorersScene: TopScorersPanel + AssistsPanel.
- `golden-boot` → GoldenBootScene: dramatic Golden Boot race (top scorers with bars/photos).
- `live-stats` → LiveStatsScene: StatsSpotlight for the hottest live match.
- `team-comparison` → TeamComparisonScene: TeamComparison of two notable teams (e.g. next SF pairing).
- `match-prediction` → MatchPredictionScene: MatchPrediction for the next upcoming match.
- `venue` → VenueScene: VenueCard for a featured venue + map-ish flourish.
- `player-spotlight` → PlayerSpotlightScene: PlayerSpotlight for the current top scorer.
- `historical` → HistoricalScene: World Cup historical records / legends list (static seed data ok).
- `world-map` → WorldMapScene: list/animated display of host venues + today's match locations.

## Scene registry — `src/components/scenes/registry.ts`
```ts
export const SCENE_REGISTRY: Record<SceneId, React.ComponentType> = { "global-dashboard": GlobalDashboardScene, ... }
```
Every SceneId from `@/lib/store/scenes` MUST have an entry.
