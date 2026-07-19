"use client";

import type { CSSProperties } from "react";
import {
  MapPin,
  Users,
  Building2,
  Sun,
  Cloud,
  CloudRain,
  CloudLightning,
  Snowflake,
  Wind,
  Droplets,
  Thermometer,
  type LucideIcon,
} from "lucide-react";
import type { StadiumWeather, Venue } from "@/lib/types";
import { GlassPanel, Kicker, AnimatedNumber } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface VenueCardProps {
  venue: Venue;
  weather?: StadiumWeather;
  /** Optional descriptor for how this venue is used (e.g. "FINAL VENUE"). */
  role?: string;
  className?: string;
}

const WEATHER_ICON: Record<StadiumWeather["condition"], LucideIcon> = {
  CLEAR: Sun,
  CLOUDY: Cloud,
  RAIN: CloudRain,
  STORM: CloudLightning,
  SNOW: Snowflake,
  WINDY: Wind,
};

const WEATHER_LABEL: Record<StadiumWeather["condition"], string> = {
  CLEAR: "Clear",
  CLOUDY: "Cloudy",
  RAIN: "Rain",
  STORM: "Storm",
  SNOW: "Snow",
  WINDY: "Windy",
};

const WEATHER_ACCENT: Record<StadiumWeather["condition"], string> = {
  CLEAR: "text-gold",
  CLOUDY: "text-ink-soft",
  RAIN: "text-blue-electric",
  STORM: "text-purple-neon",
  SNOW: "text-silver",
  WINDY: "text-blue-core",
};

/**
 * VenueCard — featured stadium card.
 * Venue name, city/country, capacity (AnimatedNumber), role, and an optional
 * live weather chip. Dark glass, gold accents, tabular numerals, title-safe.
 * Presentational: all data via props.
 */
export function VenueCard({
  venue,
  weather,
  role = "HOST VENUE",
  className,
}: VenueCardProps) {
  const WeatherIcon = weather ? WEATHER_ICON[weather.condition] : null;

  const bgStyle: CSSProperties | undefined = venue.image
    ? {
        backgroundImage: `linear-gradient(180deg, rgba(6,10,24,0.35) 0%, rgba(6,10,24,0.82) 62%, rgba(6,10,24,0.96) 100%), url(${venue.image})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : undefined;

  return (
    <GlassPanel
      variant="heavy"
      glow="gold"
      className={cn(
        "relative flex w-full flex-col justify-end overflow-hidden rounded-panel p-xl",
        "min-h-[420px]",
        className,
      )}
      style={bgStyle}
    >
      {/* gold rim + mesh flourish */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-panel ring-1 ring-[rgba(255,201,51,0.18)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-40 blur-3xl"
        style={{ background: "var(--grad-gold)" }}
      />

      {/* top row: role kicker + weather chip */}
      <div className="relative z-10 mb-auto flex items-start justify-between gap-lg">
        <div className="flex items-center gap-sm">
          <Building2 className="size-6 text-gold" strokeWidth={2} aria-hidden />
          <Kicker color="gold" className="text-label">
            {role}
          </Kicker>
        </div>

        {weather && WeatherIcon ? (
          <div
            className={cn(
              "glass-chip flex items-center gap-md rounded-chip px-md py-sm shadow-glass",
            )}
          >
            <WeatherIcon
              className={cn("size-6", WEATHER_ACCENT[weather.condition])}
              strokeWidth={2}
              aria-hidden
            />
            <div className="flex flex-col leading-none">
              <span className="font-condensed text-caption uppercase tracking-[0.08em] text-ink-mute">
                {WEATHER_LABEL[weather.condition]}
              </span>
              <span className="tabular font-stat text-stat text-ink">
                {Math.round(weather.temperatureC)}°C
              </span>
            </div>

            <div className="ml-sm flex flex-col gap-1 border-l border-[rgba(255,255,255,0.12)] pl-md">
              <span className="flex items-center gap-1.5 text-caption text-ink-soft">
                <Wind className="size-3.5 text-ink-mute" aria-hidden />
                <span className="tabular font-stat">
                  {Math.round(weather.windKph)}
                </span>
                <span className="text-ink-mute">km/h</span>
              </span>
              <span className="flex items-center gap-1.5 text-caption text-ink-soft">
                <Droplets className="size-3.5 text-ink-mute" aria-hidden />
                <span className="tabular font-stat">
                  {Math.round(weather.humidity)}
                </span>
                <span className="text-ink-mute">%</span>
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* bottom block: name, location, capacity */}
      <div className="relative z-10 mt-2xl flex flex-col gap-lg">
        <div className="flex flex-col gap-sm">
          <h3 className="font-display text-display-2 uppercase leading-[0.92] tracking-[0.01em] text-ink text-scrim">
            {venue.name}
          </h3>
          <div className="flex items-center gap-sm text-body-lg text-ink-soft">
            <MapPin className="size-5 text-gold" strokeWidth={2} aria-hidden />
            <span className="font-condensed uppercase tracking-[0.04em]">
              {venue.city}
              <span className="mx-sm text-ink-mute">/</span>
              {venue.country}
            </span>
          </div>
        </div>

        <div className="flex items-end justify-between gap-lg border-t border-[rgba(255,255,255,0.1)] pt-lg">
          <div className="flex items-center gap-md">
            <div className="flex size-11 items-center justify-center rounded-chip glass-chip">
              <Users className="size-5 text-gold" strokeWidth={2} aria-hidden />
            </div>
            <div className="flex flex-col leading-none">
              <Kicker color="mute">Capacity</Kicker>
              <span className="mt-1.5 flex items-baseline gap-1.5">
                <AnimatedNumber
                  value={venue.capacity}
                  className="text-stat-lg text-ink neon-gold"
                />
                <span className="font-condensed text-body uppercase tracking-[0.06em] text-ink-mute">
                  seats
                </span>
              </span>
            </div>
          </div>

          {weather ? (
            <div className="flex items-center gap-sm text-ink-soft">
              <Thermometer className="size-5 text-gold" strokeWidth={2} aria-hidden />
              <span className="tabular font-stat text-stat">
                {Math.round(weather.temperatureC)}°C
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </GlassPanel>
  );
}
