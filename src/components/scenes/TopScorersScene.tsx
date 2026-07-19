"use client";

/**
 * TopScorersScene — scene id "top-scorers".
 *
 * Fills the content band (between the 96px header and 72px ticker) of the fixed
 * 1920×1080 stage. Two leaderboards side by side:
 *   • TopScorersPanel (Golden Boot race) — driven by useTopScorers()
 *   • AssistsPanel     (Playmakers)      — driven by useTopAssists()
 *
 * Data hooks may return empty on the very first frames — we render a tasteful
 * empty state instead of crashing. Entrance animation via StaggerReveal.
 */

import { Award, Footprints, Feather } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTopAssists, useTopScorers } from "@/lib/data/hooks";
import { Kicker, StaggerItem, StaggerReveal } from "@/components/ui";
import { TopScorersPanel } from "@/components/broadcast/TopScorersPanel";
import { AssistsPanel } from "@/components/broadcast/AssistsPanel";

export default function TopScorersScene() {
  const scorers = useTopScorers();
  const assists = useTopAssists();

  const hasScorers = Array.isArray(scorers) && scorers.length > 0;
  const hasAssists = Array.isArray(assists) && assists.length > 0;
  const hasAny = hasScorers || hasAssists;

  return (
    <section
      className={cn(
        "relative flex h-full w-full flex-col gap-lg px-[96px] py-[24px]",
        "overflow-hidden",
      )}
    >
      {/* Ambient stage wash — bleeds behind the panels, never over text */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[image:var(--glow-hero)] opacity-70"
      />

      <StaggerReveal
        className="relative flex min-h-0 flex-1 flex-col gap-lg"
        stagger={0.08}
      >
        {/* Scene header */}
        <StaggerItem>
          <header className="flex items-end justify-between gap-lg">
            <div className="flex flex-col gap-sm">
              <Kicker color="gold">Player Charts</Kicker>
              <h1 className="flex items-center gap-md font-display text-display-1 font-bold uppercase leading-none text-ink text-scrim">
                <Award
                  className="h-[56px] w-[56px] text-gold neon-gold"
                  aria-hidden
                />
                Race for the Golden Boot
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-md">
              <LegendChip
                icon={
                  <Footprints
                    className="h-[20px] w-[20px] text-gold"
                    aria-hidden
                  />
                }
                label="Goals"
                accent="gold"
              />
              <LegendChip
                icon={
                  <Feather
                    className="h-[20px] w-[20px] text-blue-electric"
                    aria-hidden
                  />
                }
                label="Assists"
                accent="blue"
              />
            </div>
          </header>
        </StaggerItem>

        {/* Two panels side by side */}
        <StaggerItem className="flex min-h-0 flex-1">
          {hasAny ? (
            <div className="grid min-h-0 w-full flex-1 grid-cols-2 gap-lg">
              <div className="flex min-h-0 min-w-0 flex-col">
                {hasScorers ? (
                  <TopScorersPanel
                    scorers={scorers}
                    title="Golden Boot"
                    limit={8}
                  />
                ) : (
                  <PanelPlaceholder label="Awaiting top scorers…" />
                )}
              </div>
              <div className="flex min-h-0 min-w-0 flex-col">
                {hasAssists ? (
                  <AssistsPanel assists={assists.slice(0, 8)} />
                ) : (
                  <PanelPlaceholder label="Awaiting assist leaders…" />
                )}
              </div>
            </div>
          ) : (
            <EmptyState />
          )}
        </StaggerItem>
      </StaggerReveal>
    </section>
  );
}

/** Small glass legend chip explaining the two hero metrics. */
function LegendChip({
  icon,
  label,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  accent: "gold" | "blue";
}) {
  return (
    <span
      className={cn(
        "glass-chip flex items-center gap-sm rounded-chip px-lg py-sm",
        accent === "gold" ? "shadow-glow-gold" : "shadow-glow-blue-sm",
      )}
    >
      {icon}
      <span className="font-condensed text-label uppercase tracking-[0.08em] text-ink-soft">
        {label}
      </span>
    </span>
  );
}

/** Full-band empty state shown before the first snapshot populates. */
function EmptyState() {
  return (
    <div className="glass-heavy flex h-full w-full flex-col items-center justify-center gap-lg rounded-panel">
      <Award
        className="h-[96px] w-[96px] animate-float-slow text-gold/70"
        aria-hidden
      />
      <div className="flex flex-col items-center gap-sm text-center">
        <span className="font-display text-display-2 font-semibold uppercase leading-none text-ink-soft text-scrim">
          Golden Boot Standings
        </span>
        <span className="font-condensed text-h3 uppercase tracking-[0.06em] text-ink-mute">
          Loading player charts…
        </span>
      </div>
    </div>
  );
}

/** Per-column placeholder when only one leaderboard is available. */
function PanelPlaceholder({ label }: { label: string }) {
  return (
    <div className="glass-heavy flex h-full w-full items-center justify-center rounded-panel p-xl">
      <span className="font-condensed text-h3 uppercase tracking-[0.06em] text-ink-mute">
        {label}
      </span>
    </div>
  );
}
