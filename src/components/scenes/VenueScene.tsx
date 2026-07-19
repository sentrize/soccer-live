"use client";

import { useEffect, useMemo, useState } from "react";
import { MapPin, Users, Building2, Globe2, Navigation } from "lucide-react";
import type { Venue } from "@/lib/types";
import { cn, formatNumber } from "@/lib/utils";
import { useVenues } from "@/lib/data/hooks";
import {
  StaggerReveal,
  StaggerItem,
  Kicker,
  GlassPanel,
  AnimatedNumber,
} from "@/components/ui";
import { VenueCard } from "@/components/broadcast/VenueCard";

/**
 * VenueScene — host-venue showcase.
 *
 * Left: a featured VenueCard hero that rotates through every host venue once a
 * minute (deterministic, based on the current wall-clock minute so it advances
 * smoothly on air). Right: a scrollable-free list of the OTHER host venues with
 * city / country / capacity, plus a map-ish coordinate flourish.
 *
 * Fully guards for empty/undefined venue data — renders a tasteful empty state,
 * never crashes. Cleans up its rotation timer.
 */

/** Assign a broadcast-y role label to the featured venue by capacity rank. */
function roleForVenue(venue: Venue, all: Venue[]): string {
  if (all.length === 0) return "HOST VENUE";
  const byCapacity = [...all].sort((a, b) => b.capacity - a.capacity);
  if (byCapacity[0]?.id === venue.id) return "FINAL VENUE";
  if (byCapacity[1]?.id === venue.id) return "SEMI-FINAL VENUE";
  return "HOST VENUE";
}

/** Compact secondary row for one non-featured venue. */
function VenueRow({
  venue,
  rank,
  featured,
}: {
  venue: Venue;
  rank: number;
  featured: boolean;
}) {
  return (
    <GlassPanel
      variant={featured ? "neon" : "glass"}
      glow={featured ? "gold" : "none"}
      className={cn(
        "flex items-center gap-md rounded-card px-lg py-md transition-colors",
        featured && "ring-1 ring-[rgba(255,201,51,0.25)]",
      )}
    >
      {/* rank chip */}
      <div
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-chip",
          featured
            ? "bg-[image:var(--grad-gold)] text-bg-void shadow-gold-bar"
            : "glass-chip text-ink-mute",
        )}
      >
        <span className="tabular font-stat text-stat font-bold leading-none">
          {rank}
        </span>
      </div>

      {/* name + location */}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span
          className={cn(
            "truncate font-condensed text-h3 uppercase leading-none tracking-[0.01em]",
            featured ? "text-gold" : "text-ink-soft",
          )}
        >
          {venue.name}
        </span>
        <span className="flex items-center gap-1.5 text-body text-ink-mute">
          <MapPin className="size-4 text-ink-faint" strokeWidth={2} aria-hidden />
          <span className="truncate font-condensed uppercase tracking-[0.04em]">
            {venue.city}
            <span className="mx-1.5 text-ink-faint">/</span>
            {venue.country}
          </span>
        </span>
      </div>

      {/* capacity */}
      <div className="flex shrink-0 flex-col items-end leading-none">
        <span className="tabular font-stat text-stat font-bold text-ink">
          {formatNumber(venue.capacity)}
        </span>
        <span className="mt-1 flex items-center gap-1 font-condensed text-caption uppercase tracking-[0.06em] text-ink-faint">
          <Users className="size-3.5" strokeWidth={2} aria-hidden />
          seats
        </span>
      </div>
    </GlassPanel>
  );
}

export default function VenueScene() {
  const venues = useVenues();

  // Tick once per minute so the featured venue rotates on air.
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60000));

  useEffect(() => {
    const id = setInterval(() => {
      setMinute(Math.floor(Date.now() / 60000));
    }, 60000);
    return () => clearInterval(id);
  }, []);

  const list = useMemo(() => venues ?? [], [venues]);

  const featuredIndex = list.length > 0 ? minute % list.length : 0;
  const featured = list[featuredIndex];

  // Aggregate stats for the flourish rail.
  const totals = useMemo(() => {
    if (list.length === 0) return { count: 0, seats: 0, countries: 0 };
    const seats = list.reduce((sum, v) => sum + (v.capacity ?? 0), 0);
    const countries = new Set(list.map((v) => v.country)).size;
    return { count: list.length, seats, countries };
  }, [list]);

  // Empty / loading state.
  if (!featured) {
    return (
      <div className="relative flex h-full w-full items-center justify-center px-[96px] py-[24px]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0 bg-[image:var(--glow-hero)] opacity-70"
        />
        <GlassPanel
          variant="heavy"
          glow="gold"
          className="relative z-10 flex flex-col items-center gap-lg rounded-panel px-3xl py-2xl text-center"
        >
          <Globe2 className="size-16 text-gold neon-gold" aria-hidden />
          <div className="flex flex-col gap-sm">
            <Kicker color="gold" className="text-label">
              Host Venues
            </Kicker>
            <p className="font-display text-display-2 uppercase leading-none text-ink text-scrim">
              Mapping the stadiums
            </p>
            <p className="font-ui text-body-lg text-ink-mute">
              Venue data will appear here shortly.
            </p>
          </div>
        </GlassPanel>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full px-[96px] py-[24px]">
      {/* Ambient stage glow, full-bleed inside the content band. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 bg-[image:var(--glow-hero)] opacity-70"
      />

      <StaggerReveal
        stagger={0.08}
        className="relative z-10 flex h-full w-full flex-col gap-lg"
      >
        {/* Title band */}
        <StaggerItem className="shrink-0">
          <div className="flex items-end justify-between gap-lg">
            <div className="flex flex-col gap-xs">
              <Kicker color="gold" className="flex items-center gap-sm text-label">
                <Building2 className="size-5" aria-hidden />
                Host Venues
              </Kicker>
              <h1 className="font-display text-display-1 uppercase leading-none text-ink text-scrim">
                The Stadiums
              </h1>
            </div>

            {/* Aggregate flourish chips */}
            <div className="flex items-stretch gap-md">
              <SummaryChip
                icon={<Building2 className="size-5 text-gold" aria-hidden />}
                value={totals.count}
                label="Venues"
              />
              <SummaryChip
                icon={<Globe2 className="size-5 text-blue-electric" aria-hidden />}
                value={totals.countries}
                label="Nations"
              />
              <SummaryChip
                icon={<Users className="size-5 text-purple-neon" aria-hidden />}
                value={totals.seats}
                label="Total seats"
              />
            </div>
          </div>
        </StaggerItem>

        {/* Body: featured hero + venue list */}
        <StaggerItem className="min-h-0 flex-1">
          <div className="grid h-full w-full grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-lg">
            {/* Featured venue hero */}
            <div className="relative flex min-h-0 flex-col">
              <VenueCard
                venue={featured}
                role={roleForVenue(featured, list)}
                className="h-full min-h-0"
              />
              {/* map-ish coordinate flourish */}
              {typeof featured.lat === "number" &&
              typeof featured.lng === "number" ? (
                <div className="pointer-events-none absolute bottom-xl right-xl z-20 flex items-center gap-sm rounded-chip glass-chip px-md py-sm">
                  <Navigation
                    className="size-4 text-blue-electric"
                    strokeWidth={2}
                    aria-hidden
                  />
                  <span className="tabular font-stat text-caption text-ink-soft">
                    {featured.lat.toFixed(2)}°, {featured.lng.toFixed(2)}°
                  </span>
                </div>
              ) : null}
            </div>

            {/* Other host venues list */}
            <div className="flex min-h-0 flex-col gap-md">
              <div className="flex shrink-0 items-center gap-sm">
                <span
                  className="h-[24px] w-[4px] rounded-chip bg-gold shadow-gold-bar"
                  aria-hidden
                />
                <Kicker color="mute" className="text-label">
                  All Host Venues
                </Kicker>
              </div>

              <div className="flex min-h-0 flex-1 flex-col gap-sm overflow-hidden">
                {list.map((venue, i) => (
                  <VenueRow
                    key={venue.id}
                    venue={venue}
                    rank={i + 1}
                    featured={venue.id === featured.id}
                  />
                ))}
              </div>
            </div>
          </div>
        </StaggerItem>
      </StaggerReveal>
    </div>
  );
}

/** Small summary stat chip for the title band. */
function SummaryChip({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: number;
  label: string;
}) {
  return (
    <div className="flex items-center gap-md rounded-card glass-chip px-lg py-md">
      <div className="flex size-10 items-center justify-center rounded-chip bg-[rgba(255,255,255,0.05)]">
        {icon}
      </div>
      <div className="flex flex-col leading-none">
        <AnimatedNumber
          value={value}
          className="text-stat-lg font-bold text-ink"
        />
        <span className="mt-1 font-condensed text-caption uppercase tracking-[0.08em] text-ink-faint">
          {label}
        </span>
      </div>
    </div>
  );
}
