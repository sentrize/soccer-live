import { getProvider, getSimEngine } from "@/lib/data";
import { config } from "@/lib/config";
import type { TournamentSnapshot } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Server-side snapshot endpoint. Fetches from the configured provider
 * (e.g. Football-Data.org) with the API key kept on the server, and falls back
 * to the deterministic simulation if the real feed is missing/empty/errored so
 * the 24/7 stream never goes dark. A short in-memory TTL protects free-tier
 * rate limits (Football-Data.org = 10 req/min) across multiple viewers.
 */

type Cache = { snapshot: TournamentSnapshot; source: string; ts: number };
const g = globalThis as unknown as { __wcSnapCache?: Cache };
// Simulation refreshes fast (kept lively); real feeds cache longer to respect
// free-tier rate limits (Football-Data.org = 10 req/min).
const TTL_MS = config.provider === "simulation" ? 1200 : 15_000;

function simFallback(): TournamentSnapshot {
  const engine = getSimEngine();
  const now = Date.now();
  engine.tick(now);
  return engine.getSnapshot(now);
}

function isEmpty(s: TournamentSnapshot): boolean {
  return (
    s.liveMatches.length === 0 &&
    s.upcomingMatches.length === 0 &&
    s.finishedMatches.length === 0
  );
}

export async function GET() {
  const now = Date.now();
  if (g.__wcSnapCache && now - g.__wcSnapCache.ts < TTL_MS) {
    return json(g.__wcSnapCache.snapshot, g.__wcSnapCache.source, true);
  }

  let snapshot: TournamentSnapshot;
  let source: string;
  try {
    const provider = getProvider();
    snapshot = await provider.getSnapshot();
    source = provider.id;
    // Real provider returned nothing useful (off-window / bad token) → simulate.
    if (provider.id !== "simulation" && isEmpty(snapshot)) {
      snapshot = simFallback();
      source = `${provider.id}:empty→simulation`;
    }
  } catch (err) {
    snapshot = simFallback();
    source = `error→simulation (${String(err).slice(0, 120)})`;
  }

  g.__wcSnapCache = { snapshot, source, ts: now };
  return json(snapshot, source, false);
}

function json(snapshot: TournamentSnapshot, source: string, cached: boolean) {
  return Response.json(
    { snapshot, source, cached, provider: config.provider },
    { headers: { "Cache-Control": "no-store" } },
  );
}
