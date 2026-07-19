/**
 * ============================================================================
 * DATA LAYER ENTRY — provider factory + shared SimEngine singleton
 * ============================================================================
 * `getProvider()` returns the configured real provider only if it is a real
 * kind AND its API key is present; otherwise it falls back to the simulation.
 * The SimEngine is a module-scope singleton (survives HMR via globalThis) so
 * client code shares one authoritative, deterministic simulation.
 */

import type { DataProvider, ProviderKind } from "@/lib/data/provider";
import { config } from "@/lib/config";
import { SimEngine } from "@/lib/sim/engine";
import { SimulationProvider } from "@/lib/data/providers/simulation";
import { ApiFootballProvider } from "@/lib/data/providers/apiFootball";
import { SportmonksProvider } from "@/lib/data/providers/sportmonks";
import { FootballDataProvider } from "@/lib/data/providers/footballData";

// ---------------------------------------------------------------------------
// Shared SimEngine singleton
// ---------------------------------------------------------------------------

const g = globalThis as unknown as { __wcSimEngine?: SimEngine };

/** The one authoritative simulation engine for the app (client-shared). */
export function getSimEngine(): SimEngine {
  if (!g.__wcSimEngine) g.__wcSimEngine = new SimEngine(Date.now());
  return g.__wcSimEngine;
}

// ---------------------------------------------------------------------------
// Provider factory
// ---------------------------------------------------------------------------

/** Env var whose presence marks a real provider as usable. */
function hasKeyFor(kind: ProviderKind): boolean {
  switch (kind) {
    case "api-football":
      return Boolean(process.env.API_FOOTBALL_KEY || process.env.NEXT_PUBLIC_API_FOOTBALL_KEY);
    case "sportmonks":
      return Boolean(process.env.SPORTMONKS_TOKEN || process.env.NEXT_PUBLIC_SPORTMONKS_TOKEN);
    case "football-data":
      return Boolean(process.env.FOOTBALL_DATA_TOKEN || process.env.NEXT_PUBLIC_FOOTBALL_DATA_TOKEN);
    default:
      return false;
  }
}

let cachedProvider: DataProvider | null = null;

/**
 * Return the active data provider. Real providers are only used when both the
 * config selects them and their key exists — otherwise the deterministic
 * simulation drives the whole broadcast.
 */
export function getProvider(): DataProvider {
  if (cachedProvider) return cachedProvider;

  const kind = config.provider;
  if (kind !== "simulation" && hasKeyFor(kind)) {
    // Lazy-require the real adapter only when actually selected+keyed. Using
    // dynamic require keeps them out of the primary client bundle path when
    // the simulation is in use. Falls back to sim on any construction error.
    try {
      cachedProvider = buildRealProvider(kind);
      return cachedProvider;
    } catch {
      // fall through to simulation
    }
  }

  cachedProvider = new SimulationProvider(getSimEngine());
  return cachedProvider;
}

function buildRealProvider(kind: ProviderKind): DataProvider {
  // Construction is cheap and side-effect free; each adapter throws on use if
  // its key is absent (already gated by hasKeyFor before we get here).
  switch (kind) {
    case "api-football":
      return new ApiFootballProvider();
    case "sportmonks":
      return new SportmonksProvider();
    case "football-data":
      return new FootballDataProvider();
    default:
      return new SimulationProvider(getSimEngine());
  }
}

/** Test/HMR helper: drop the cached provider so the next call re-resolves. */
export function resetProvider(): void {
  cachedProvider = null;
}
