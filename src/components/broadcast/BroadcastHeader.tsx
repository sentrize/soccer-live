"use client";

import { useEffect, useState } from "react";
import { Radio, Trophy } from "lucide-react";
import type { Stage, Tournament } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LiveBadge, WorldClock, Kicker } from "@/components/ui";

export interface BroadcastHeaderProps {
  tournament: Tournament;
  liveCount: number;
}

/** Human-readable banner label for the current tournament stage. */
const STAGE_LABEL: Record<Stage, string> = {
  GROUP: "GROUP STAGE",
  ROUND_OF_32: "ROUND OF 32",
  ROUND_OF_16: "ROUND OF 16",
  QUARTER_FINAL: "QUARTER-FINALS",
  SEMI_FINAL: "SEMI-FINALS",
  THIRD_PLACE: "THIRD-PLACE PLAY-OFF",
  FINAL: "THE FINAL",
};

/** Live UTC date, e.g. "SAT 12 JUL 2026". Ticks each minute; cleans up. */
function useUtcDate(): string {
  const [date, setDate] = useState<string>("");

  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
    const update = () => setDate(fmt.format(new Date()).toUpperCase());
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, []);

  return date;
}

/**
 * Top broadcast bar (h=96, title-safe). Presentational — data via props.
 * Left: tournament logo + "FOOTBALL WORLD CUP LIVE". Center: current stage
 * banner. Right: LiveBadge + UTC WorldClock + date. Glass underlay.
 */
export function BroadcastHeader({ tournament, liveCount }: BroadcastHeaderProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const utcDate = useUtcDate();
  const stageLabel = STAGE_LABEL[tournament.currentStage] ?? "LIVE COVERAGE";
  const showLogo = Boolean(tournament.logo) && !logoFailed;

  return (
    <header
      className={cn(
        "glass-heavy relative z-40 flex h-[96px] w-full items-center justify-between",
        "border-b border-white/10 px-[96px]",
        "shadow-glass",
      )}
    >
      {/* subtle brand glow underlay */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-40 bg-[image:var(--grad-brand)]"
      />

      {/* Left: logo + wordmark */}
      <div className="relative flex items-center gap-lg">
        <div className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-card glass-chip shadow-glow-gold">
          {showLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={tournament.logo}
              alt={tournament.name}
              width={48}
              height={48}
              onError={() => setLogoFailed(true)}
              className="h-[48px] w-[48px] object-contain"
            />
          ) : (
            <Trophy className="h-[36px] w-[36px] text-gold" aria-hidden />
          )}
        </div>

        <div className="flex flex-col gap-xs leading-none">
          <div className="flex items-center gap-sm">
            <Radio className="h-[16px] w-[16px] text-live" aria-hidden />
            <Kicker color="live">On Air</Kicker>
          </div>
          <h1 className="font-display text-h2 font-bold uppercase leading-none tracking-[0.02em] text-ink neon-gold">
            Football World Cup <span className="text-gold">Live</span>
          </h1>
        </div>
      </div>

      {/* Center: current stage banner */}
      <div className="relative flex flex-col items-center gap-xs">
        <Kicker color="mute">{tournament.name}</Kicker>
        <span className="font-display text-display-2 font-bold uppercase leading-none tracking-[0.06em] text-ink text-scrim">
          {stageLabel}
        </span>
      </div>

      {/* Right: live badge + UTC clock + date */}
      <div className="relative flex items-center gap-lg">
        <LiveBadge minute={liveCount > 0 ? `${liveCount} LIVE` : undefined} />
        <div className="h-[40px] w-px bg-white/10" aria-hidden />
        <WorldClock timezone="UTC" className="items-end" />
        <div className="flex flex-col items-end gap-xs leading-none">
          <Kicker color="blue">UTC</Kicker>
          <span className="tabular font-condensed text-body-lg uppercase tracking-[0.06em] leading-none text-ink-soft">
            {utcDate || " "}
          </span>
        </div>
      </div>
    </header>
  );
}
