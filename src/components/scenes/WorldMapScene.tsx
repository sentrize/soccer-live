"use client";

import { useMemo } from "react";
import { MapPin, Users, Globe2, Radio } from "lucide-react";
import type { Match, Venue } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  useVenues,
  useLiveMatches,
  useUpcoming,
  useFinished,
} from "@/lib/data/hooks";
import {
  Kicker,
  AnimatedNumber,
  StaggerReveal,
  StaggerItem,
} from "@/components/ui";

/**
 * WorldMapScene — "HOST CITIES 2026".
 *
 * Fills the content band between the 96px header and 72px ticker. Presents the
 * 16 host venues across the USA / Canada / Mexico as a cinematic grid of dark
 * glass tiles (city + country flag + capacity), and highlights venues hosting a
 * match today. A subtle SVG map flourish plots every venue by lat/lng behind
 * the grid, pulsing the ones that are live/hosting today.
 *
 * Data arrives from `useVenues()` + match hooks (all may be empty on the first
 * frame) — we guard for that with a tasteful empty state and never crash.
 */
export default function WorldMapScene() {
  const venues = useVenues();
  const live = useLiveMatches();
  const upcoming = useUpcoming();
  const finished = useFinished();

  // Country flag lookup (emoji — no per-country flag URL exists on `Venue`).
  const flagFor = (country: string): string => {
    const key = country.trim().toUpperCase();
    if (key === "USA" || key === "UNITED STATES" || key === "US") return "🇺🇸";
    if (key === "CANADA" || key === "CAN") return "🇨🇦";
    if (key === "MEXICO" || key === "MEX") return "🇲🇽";
    return "🏳️";
  };

  // Which venue ids host a match today (or are live right now)?
  const { todaysVenueIds, liveVenueIds } = useMemo(() => {
    const todays = new Set<string>();
    const liveIds = new Set<string>();
    const now = new Date();
    const isToday = (iso: string): boolean => {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return false;
      return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    };

    for (const m of live) {
      if (m.venue?.id) {
        todays.add(m.venue.id);
        liveIds.add(m.venue.id);
      }
    }
    const dated: Match[] = [...upcoming, ...finished];
    for (const m of dated) {
      if (m.venue?.id && m.kickoff && isToday(m.kickoff)) {
        todays.add(m.venue.id);
      }
    }
    return { todaysVenueIds: todays, liveVenueIds: liveIds };
  }, [live, upcoming, finished]);

  // Stable, presentation-friendly ordering: hosting-today first, then capacity.
  const ordered = useMemo(() => {
    return [...venues]
      .sort((a, b) => {
        const at = todaysVenueIds.has(a.id) ? 1 : 0;
        const bt = todaysVenueIds.has(b.id) ? 1 : 0;
        if (at !== bt) return bt - at;
        return (b.capacity ?? 0) - (a.capacity ?? 0);
      })
      .slice(0, 16);
  }, [venues, todaysVenueIds]);

  // Country tallies for the header summary.
  const countryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of venues) {
      const flag = flagFor(v.country);
      counts.set(flag, (counts.get(flag) ?? 0) + 1);
    }
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [venues]);

  const hostingTodayCount = todaysVenueIds.size;

  /* ------------------------------- empty state ------------------------------ */
  if (venues.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center px-[96px] py-[24px]">
        <div className="glass-heavy flex flex-col items-center gap-lg rounded-panel px-3xl py-3xl text-center">
          <Globe2 className="h-[72px] w-[72px] text-gold opacity-70" aria-hidden />
          <div className="flex flex-col gap-sm">
            <Kicker color="gold">Host Cities 2026</Kicker>
            <p className="font-display text-display-2 uppercase leading-none text-ink-soft">
              Mapping The Venues
            </p>
            <p className="font-ui text-body-lg text-ink-mute">
              Sixteen stadiums across three nations, loading now.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden px-[96px] py-[24px]">
      {/* Ambient hero glow + full-bleed map flourish. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[image:var(--glow-hero)] opacity-70"
      />
      <MapFlourish
        venues={venues}
        todaysVenueIds={todaysVenueIds}
        liveVenueIds={liveVenueIds}
      />

      <StaggerReveal className="relative flex h-full flex-col gap-lg" stagger={0.07}>
        {/* Header row */}
        <StaggerItem>
          <div className="flex items-end justify-between gap-lg">
            <div className="flex items-center gap-lg">
              <span className="flex h-[64px] w-[64px] items-center justify-center rounded-panel bg-[image:var(--grad-gold)] shadow-glow-gold">
                <Globe2 className="h-[38px] w-[38px] text-[#3a2600]" aria-hidden />
              </span>
              <div className="flex flex-col gap-xs">
                <Kicker color="gold">United 2026 · USA · Canada · Mexico</Kicker>
                <h1 className="font-display text-display-1 uppercase leading-none tracking-[-0.01em] text-ink neon-gold">
                  Host Cities 2026
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-md">
              {/* Country tallies */}
              <div className="glass-chip flex items-center gap-md rounded-chip px-md py-sm">
                {[...countryCounts.entries()].map(([flag, count]) => (
                  <span key={flag} className="flex items-center gap-1.5 leading-none">
                    <span className="text-[26px]" aria-hidden>
                      {flag}
                    </span>
                    <span className="font-stat tabular text-stat text-ink-soft">
                      {count}
                    </span>
                  </span>
                ))}
              </div>

              {/* Hosting-today pill */}
              <span
                className={cn(
                  "flex items-center gap-sm rounded-chip px-md py-sm",
                  hostingTodayCount > 0
                    ? "glass-chip shadow-glow-green ring-1 ring-live/40"
                    : "glass-chip",
                )}
              >
                <Radio
                  className={cn(
                    "h-[20px] w-[20px]",
                    hostingTodayCount > 0
                      ? "text-live animate-live-pulse"
                      : "text-ink-mute",
                  )}
                  aria-hidden
                />
                <span className="font-stat tabular text-stat text-ink">
                  {hostingTodayCount}
                </span>
                <span className="font-condensed text-label uppercase tracking-[0.08em] text-ink-mute">
                  Hosting Today
                </span>
              </span>
            </div>
          </div>
        </StaggerItem>

        {/* Venue grid — 16 tiles in a 4×4 layout that fills the band. */}
        <StaggerItem className="min-h-0 flex-1">
          <StaggerReveal
            className="grid h-full min-h-0 grid-cols-4 grid-rows-4 gap-md"
            stagger={0.03}
          >
            {ordered.map((venue) => (
              <StaggerItem key={venue.id} className="min-h-0">
                <VenueTile
                  venue={venue}
                  flag={flagFor(venue.country)}
                  hostingToday={todaysVenueIds.has(venue.id)}
                  live={liveVenueIds.has(venue.id)}
                />
              </StaggerItem>
            ))}
          </StaggerReveal>
        </StaggerItem>
      </StaggerReveal>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Venue tile                                                                 */
/* -------------------------------------------------------------------------- */

function VenueTile({
  venue,
  flag,
  hostingToday,
  live,
}: {
  venue: Venue;
  flag: string;
  hostingToday: boolean;
  live: boolean;
}) {
  return (
    <div
      className={cn(
        "group relative flex h-full flex-col justify-between overflow-hidden rounded-card p-md transition-shadow",
        hostingToday
          ? "glass-neon shadow-glow-gold"
          : "glass ring-1 ring-[rgba(255,255,255,0.08)]",
      )}
    >
      {/* Warm wash behind hosting-today tiles. */}
      {hostingToday ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 90% 70% at 50% 0%, rgba(255,201,51,0.22) 0%, transparent 65%)",
          }}
        />
      ) : null}

      {/* Top row: flag + status chip */}
      <div className="relative z-10 flex items-start justify-between gap-sm">
        <span
          className="text-[34px] leading-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]"
          aria-hidden
        >
          {flag}
        </span>

        {live ? (
          <span className="flex items-center gap-1.5 rounded-chip bg-live/15 px-2 py-1 ring-1 ring-live/40">
            <span className="live-dot h-[8px] w-[8px] rounded-full bg-live animate-live-pulse" />
            <span className="font-condensed text-label uppercase tracking-[0.08em] text-live">
              Live
            </span>
          </span>
        ) : hostingToday ? (
          <span className="flex items-center gap-1.5 rounded-chip bg-gold/15 px-2 py-1 ring-1 ring-gold/40">
            <MapPin className="h-[13px] w-[13px] text-gold" aria-hidden />
            <span className="font-condensed text-label uppercase tracking-[0.08em] text-gold">
              Today
            </span>
          </span>
        ) : null}
      </div>

      {/* City + venue name */}
      <div className="relative z-10 mt-auto flex flex-col gap-1">
        <h3
          className={cn(
            "truncate font-display text-h1 font-semibold uppercase leading-none tracking-[0.01em] text-scrim",
            hostingToday ? "text-ink neon-gold" : "text-ink",
          )}
          title={venue.city}
        >
          {venue.city}
        </h3>
        <p className="flex items-center gap-1.5 truncate font-condensed text-body uppercase tracking-[0.04em] text-ink-mute">
          <MapPin
            className={cn(
              "h-[15px] w-[15px] shrink-0",
              hostingToday ? "text-gold" : "text-ink-faint",
            )}
            aria-hidden
          />
          <span className="truncate" title={venue.name}>
            {venue.name}
          </span>
        </p>
      </div>

      {/* Capacity footer */}
      <div className="relative z-10 mt-md flex items-center justify-between gap-sm border-t border-[rgba(255,255,255,0.1)] pt-sm">
        <span className="flex items-center gap-1.5">
          <Users
            className={cn(
              "h-[16px] w-[16px]",
              hostingToday ? "text-gold" : "text-ink-faint",
            )}
            aria-hidden
          />
          <AnimatedNumber
            value={venue.capacity}
            className={cn(
              "font-stat text-stat leading-none",
              hostingToday ? "text-gold neon-gold" : "text-ink-soft",
            )}
          />
        </span>
        <span className="font-condensed text-caption uppercase tracking-[0.06em] text-ink-faint">
          {venue.country}
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Map flourish — SVG dots plotted by lat/lng                                 */
/* -------------------------------------------------------------------------- */

/**
 * A subtle, full-bleed dot-map behind the content. We normalise each venue's
 * lat/lng into the North-America bounding box actually spanned by the 16
 * stadiums, then plot a soft dot per venue (pulsing for live/today). Purely
 * decorative and pointer-events-none so it never blocks the grid.
 */
function MapFlourish({
  venues,
  todaysVenueIds,
  liveVenueIds,
}: {
  venues: Venue[];
  todaysVenueIds: Set<string>;
  liveVenueIds: Set<string>;
}) {
  const points = useMemo(() => {
    const withCoords = venues.filter(
      (v) => typeof v.lat === "number" && typeof v.lng === "number",
    );
    if (withCoords.length === 0) return [];

    const lats = withCoords.map((v) => v.lat as number);
    const lngs = withCoords.map((v) => v.lng as number);
    // Pad the bounding box so dots don't sit on the extreme edges.
    const minLat = Math.min(...lats) - 3;
    const maxLat = Math.max(...lats) + 3;
    const minLng = Math.min(...lngs) - 3;
    const maxLng = Math.max(...lngs) + 3;
    const spanLat = Math.max(maxLat - minLat, 0.001);
    const spanLng = Math.max(maxLng - minLng, 0.001);

    return withCoords.map((v) => ({
      id: v.id,
      // x from longitude (west→east), y from latitude (north→south, so invert).
      x: ((v.lng! - minLng) / spanLng) * 100,
      y: (1 - (v.lat! - minLat) / spanLat) * 100,
      today: todaysVenueIds.has(v.id),
      live: liveVenueIds.has(v.id),
    }));
  }, [venues, todaysVenueIds, liveVenueIds]);

  if (points.length === 0) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-[0.5]"
    >
      <svg
        className="h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <radialGradient id="wm-dot-gold" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255,201,51,0.95)" />
            <stop offset="100%" stopColor="rgba(255,201,51,0)" />
          </radialGradient>
          <radialGradient id="wm-dot-live" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(34,224,122,0.95)" />
            <stop offset="100%" stopColor="rgba(34,224,122,0)" />
          </radialGradient>
        </defs>

        {/* Connective mesh: faint lines from each host to its nearest neighbour. */}
        {points.map((p, i) => {
          const next = points[(i + 1) % points.length];
          return (
            <line
              key={`ln-${p.id}`}
              x1={p.x}
              y1={p.y}
              x2={next.x}
              y2={next.y}
              stroke="rgba(56,189,248,0.10)"
              strokeWidth={0.18}
            />
          );
        })}

        {/* Host dots. */}
        {points.map((p) => {
          const accent = p.live
            ? "url(#wm-dot-live)"
            : p.today
              ? "url(#wm-dot-gold)"
              : "rgba(56,189,248,0.55)";
          const glowR = p.live || p.today ? 3.4 : 1.6;
          return (
            <g key={`dot-${p.id}`}>
              {(p.live || p.today) && (
                <circle cx={p.x} cy={p.y} r={glowR} fill={accent}>
                  <animate
                    attributeName="opacity"
                    values="0.85;0.25;0.85"
                    dur="1.6s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="r"
                    values={`${glowR * 0.7};${glowR * 1.3};${glowR * 0.7}`}
                    dur="1.6s"
                    repeatCount="indefinite"
                  />
                </circle>
              )}
              <circle
                cx={p.x}
                cy={p.y}
                r={0.85}
                fill={
                  p.live
                    ? "rgba(34,224,122,0.95)"
                    : p.today
                      ? "rgba(255,201,51,0.95)"
                      : "rgba(56,189,248,0.85)"
                }
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
