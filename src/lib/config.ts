import type { ProviderKind } from "@/lib/data/provider";

/** Runtime configuration derived from environment variables (with safe defaults). */
export const config = {
  provider: (process.env.NEXT_PUBLIC_DATA_PROVIDER ?? "simulation") as ProviderKind,
  competitionId: process.env.NEXT_PUBLIC_COMPETITION_ID ?? "1",
  season: Number(process.env.NEXT_PUBLIC_SEASON ?? "2026"),
  sceneDurationMs:
    Number(process.env.NEXT_PUBLIC_SCENE_DURATION ?? "30") * 1000,
  refreshIntervalMs: Number(process.env.NEXT_PUBLIC_REFRESH_INTERVAL ?? "5000"),
  simSpeed: Number(process.env.NEXT_PUBLIC_SIM_SPEED ?? "1"),
} as const;

export type AppConfig = typeof config;
