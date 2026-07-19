import type { ComponentType } from "react";
import type { SceneId } from "@/lib/store/scenes";

import GlobalDashboardScene from "./GlobalDashboardScene";
import LiveMatchScene from "./LiveMatchScene";
import MultiLiveScene from "./MultiLiveScene";
import TodaysMatchesScene from "./TodaysMatchesScene";
import GroupTablesScene from "./GroupTablesScene";
import BracketScene from "./BracketScene";
import TopScorersScene from "./TopScorersScene";
import GoldenBootScene from "./GoldenBootScene";
import LiveStatsScene from "./LiveStatsScene";
import TeamComparisonScene from "./TeamComparisonScene";
import MatchPredictionScene from "./MatchPredictionScene";
import VenueScene from "./VenueScene";
import PlayerSpotlightScene from "./PlayerSpotlightScene";
import HistoricalScene from "./HistoricalScene";
import WorldMapScene from "./WorldMapScene";

/** Every SceneId maps to its full-stage scene component. */
export const SCENE_REGISTRY: Record<SceneId, ComponentType> = {
  "global-dashboard": GlobalDashboardScene,
  "live-match": LiveMatchScene,
  "multi-live": MultiLiveScene,
  "todays-matches": TodaysMatchesScene,
  "group-tables": GroupTablesScene,
  bracket: BracketScene,
  "top-scorers": TopScorersScene,
  "golden-boot": GoldenBootScene,
  "live-stats": LiveStatsScene,
  "team-comparison": TeamComparisonScene,
  "match-prediction": MatchPredictionScene,
  venue: VenueScene,
  "player-spotlight": PlayerSpotlightScene,
  historical: HistoricalScene,
  "world-map": WorldMapScene,
};
