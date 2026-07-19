/**
 * ============================================================================
 * SEED — 16 World Cup 2026 venues (DATA_MODEL §4.2)
 * ============================================================================
 * FIFA strips stadium sponsor names during the tournament, so `name` is the
 * sponsor-stripped FIFA name and `sponsorName` is kept for tooltips/subtitles.
 * Adapted to the UI-facing `Venue` type (string IDs; no `role`/`slug`/`tz`
 * fields on the domain type — those extra facts are folded into the seed via
 * the sibling `VENUE_META` map so scenes that want them can look them up).
 */

import type { Venue } from "@/lib/types";

/** Extra venue facts not on the domain `Venue` (role in bracket + IANA tz). */
export interface VenueMeta {
  slug: string;
  sponsorName: string;
  timezone: string; // IANA, for dual clocks
  role: "OPENING" | "GROUP" | "R32" | "R16" | "QF" | "SEMI" | "3RD" | "FINAL";
}

interface VenueSeed extends VenueMeta {
  id: string;
  name: string;
  city: string;
  country: "USA" | "Canada" | "Mexico";
  capacity: number;
  lat: number;
  lng: number;
}

/** Canonical seed rows — the single source for both `VENUES` and `VENUE_META`. */
const VENUE_ROWS: VenueSeed[] = [
  { id: "v1",  slug: "nyj", name: "New York New Jersey Stadium",   sponsorName: "MetLife Stadium",        city: "East Rutherford", country: "USA",    capacity: 82500, lat: 40.8135, lng: -74.0745, timezone: "America/New_York",    role: "FINAL" },
  { id: "v2",  slug: "dal", name: "Dallas Stadium",                sponsorName: "AT&T Stadium",           city: "Arlington",       country: "USA",    capacity: 94000, lat: 32.7473, lng: -97.0945, timezone: "America/Chicago",     role: "SEMI" },
  { id: "v3",  slug: "atl", name: "Atlanta Stadium",               sponsorName: "Mercedes-Benz Stadium",  city: "Atlanta",         country: "USA",    capacity: 71000, lat: 33.7554, lng: -84.4008, timezone: "America/New_York",    role: "SEMI" },
  { id: "v4",  slug: "lax", name: "Los Angeles Stadium",           sponsorName: "SoFi Stadium",           city: "Inglewood",       country: "USA",    capacity: 70240, lat: 33.9535, lng: -118.3392, timezone: "America/Los_Angeles", role: "QF" },
  { id: "v5",  slug: "mia", name: "Miami Stadium",                 sponsorName: "Hard Rock Stadium",      city: "Miami Gardens",   country: "USA",    capacity: 65326, lat: 25.9580, lng: -80.2389, timezone: "America/New_York",    role: "3RD" },
  { id: "v6",  slug: "mex", name: "Mexico City Stadium",           sponsorName: "Estadio Azteca",         city: "Mexico City",     country: "Mexico", capacity: 87000, lat: 19.3029, lng: -99.1505, timezone: "America/Mexico_City", role: "OPENING" },
  { id: "v7",  slug: "kan", name: "Kansas City Stadium",           sponsorName: "Arrowhead Stadium",      city: "Kansas City",     country: "USA",    capacity: 76416, lat: 39.0489, lng: -94.4839, timezone: "America/Chicago",     role: "QF" },
  { id: "v8",  slug: "sfo", name: "San Francisco Bay Area Stadium", sponsorName: "Levi's Stadium",        city: "Santa Clara",     country: "USA",    capacity: 70909, lat: 37.4030, lng: -121.9700, timezone: "America/Los_Angeles", role: "GROUP" },
  { id: "v9",  slug: "sea", name: "Seattle Stadium",               sponsorName: "Lumen Field",            city: "Seattle",         country: "USA",    capacity: 69000, lat: 47.5952, lng: -122.3316, timezone: "America/Los_Angeles", role: "GROUP" },
  { id: "v10", slug: "bos", name: "Boston Stadium",                sponsorName: "Gillette Stadium",       city: "Foxborough",      country: "USA",    capacity: 65878, lat: 42.0909, lng: -71.2643, timezone: "America/New_York",    role: "QF" },
  { id: "v11", slug: "phi", name: "Philadelphia Stadium",          sponsorName: "Lincoln Financial Field", city: "Philadelphia",   country: "USA",    capacity: 69796, lat: 39.9008, lng: -75.1675, timezone: "America/New_York",    role: "R16" },
  { id: "v12", slug: "hou", name: "Houston Stadium",               sponsorName: "NRG Stadium",            city: "Houston",         country: "USA",    capacity: 72220, lat: 29.6847, lng: -95.4107, timezone: "America/Chicago",     role: "R16" },
  { id: "v13", slug: "gua", name: "Guadalajara Stadium",           sponsorName: "Estadio Akron",          city: "Guadalajara",     country: "Mexico", capacity: 48071, lat: 20.6819, lng: -103.4625, timezone: "America/Mexico_City", role: "GROUP" },
  { id: "v14", slug: "mon", name: "Monterrey Stadium",             sponsorName: "Estadio BBVA",           city: "Monterrey",       country: "Mexico", capacity: 53500, lat: 25.6690, lng: -100.2443, timezone: "America/Monterrey",   role: "GROUP" },
  { id: "v15", slug: "tor", name: "Toronto Stadium",               sponsorName: "BMO Field",              city: "Toronto",         country: "Canada", capacity: 45000, lat: 43.6332, lng: -79.4185, timezone: "America/Toronto",     role: "GROUP" },
  { id: "v16", slug: "van", name: "Vancouver Stadium",             sponsorName: "BC Place",               city: "Vancouver",       country: "Canada", capacity: 54500, lat: 49.2768, lng: -123.1120, timezone: "America/Vancouver",   role: "R16" },
];

/** Public domain-typed venues (used across the UI). */
export const VENUES: Venue[] = VENUE_ROWS.map((v) => ({
  id: v.id,
  name: v.name,
  city: v.city,
  country: v.country,
  capacity: v.capacity,
  lat: v.lat,
  lng: v.lng,
  // A representative stadium image (Wikimedia is CSP-friendly; scenes may override).
  image: `https://images.weserv.nl/?url=upload.wikimedia.org&w=1280`,
}));

/** Sidecar metadata keyed by venue id (slug / sponsor / tz / bracket role). */
export const VENUE_META: Record<string, VenueMeta> = Object.fromEntries(
  VENUE_ROWS.map((v) => [
    v.id,
    { slug: v.slug, sponsorName: v.sponsorName, timezone: v.timezone, role: v.role },
  ]),
);

/** Lookup a venue by slug (e.g. "lax" → the LA stadium). */
export const VENUE_BY_SLUG: Record<string, Venue> = Object.fromEntries(
  VENUE_ROWS.map((v) => [v.slug, VENUES.find((x) => x.id === v.id)!]),
);

export function getVenue(id: string): Venue | undefined {
  return VENUES.find((v) => v.id === id);
}

export function getVenueBySlug(slug: string): Venue | undefined {
  return VENUE_BY_SLUG[slug];
}
