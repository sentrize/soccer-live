"use client";

import { useMemo } from "react";
import { Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLiveMatches } from "@/lib/data/hooks";
import type { Match } from "@/lib/types";
import { GlassPanel, SectionTitle, StaggerReveal, StaggerItem } from "@/components/ui";
import { LiveMatchCard } from "@/components/broadcast/LiveMatchCard";
import { Scorebug } from "@/components/broadcast/Scorebug";

/**
 * MultiLiveScene — the "LIVE NOW" wall.
 *
 * Renders every currently-live match at once, choosing a layout that keeps the
 * cards readable on the 1920×1080 stage as the count grows:
 *   • 1 match       → a single featured LiveMatchCard, centered.
 *   • 2 matches     → two full LiveMatchCards side by side.
 *   • 3–4 matches   → a 2-column grid of (non-featured) LiveMatchCards.
 *   • 5+ matches    → a 3-column grid of compact Scorebugs.
 *
 * Fills the content band between the 96px header and 72px ticker. Guards for the
 * empty case (no live matches) with a tasteful holding state.
 */
export default function MultiLiveScene() {
  const liveMatches = useLiveMatches();

  const matches: Match[] = liveMatches ?? [];
  const count = matches.length;

  // Pick the presentation strategy from the live count.
  const layout = useMemo(() => {
    if (count <= 1) return "single" as const;
    if (count === 2) return "pair" as const;
    if (count <= 4) return "cards" as const;
    return "bugs" as const;
  }, [count]);

  return (
    <section className="flex h-full w-full flex-col px-[96px] py-[24px]">
      {/* Ambient stage glow behind the whole wall. */}
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-[image:var(--glow-hero)] opacity-70"
        aria-hidden
      />

      {/* ── Title bar ─────────────────────────────────────────────────────── */}
      <div className="flex shrink-0 items-center justify-between gap-lg pb-lg">
        <SectionTitle
          title="Live Now"
          kicker="Every Match, In Play"
          icon={Radio}
          accent="gold"
        />
        {count > 0 ? (
          <span className="glass-chip inline-flex items-center gap-sm px-lg py-sm leading-none">
            <span className="live-dot" aria-hidden />
            <span className="tabular font-stat text-stat-lg font-bold text-live neon-green">
              {count}
            </span>
            <span className="font-condensed text-label uppercase tracking-[0.08em] text-ink-mute">
              {count === 1 ? "Match Live" : "Matches Live"}
            </span>
          </span>
        ) : null}
      </div>

      {/* ── Content band ──────────────────────────────────────────────────── */}
      {count === 0 ? (
        <EmptyState />
      ) : layout === "single" ? (
        <StaggerReveal
          className="flex min-h-0 flex-1 items-center justify-center"
          stagger={0.07}
        >
          <StaggerItem className="w-full max-w-[1200px]">
            <LiveMatchCard match={matches[0]} featured />
          </StaggerItem>
        </StaggerReveal>
      ) : layout === "pair" ? (
        <StaggerReveal
          className="grid min-h-0 flex-1 grid-cols-2 items-stretch gap-lg"
          stagger={0.08}
        >
          {matches.map((m) => (
            <StaggerItem key={m.id} className="flex">
              <LiveMatchCard match={m} />
            </StaggerItem>
          ))}
        </StaggerReveal>
      ) : layout === "cards" ? (
        <StaggerReveal
          className="grid min-h-0 flex-1 grid-cols-2 content-start gap-lg overflow-hidden"
          stagger={0.07}
        >
          {matches.map((m) => (
            <StaggerItem key={m.id} className="flex">
              <LiveMatchCard match={m} />
            </StaggerItem>
          ))}
        </StaggerReveal>
      ) : (
        <StaggerReveal
          className={cn(
            "grid min-h-0 flex-1 content-start gap-lg overflow-hidden",
            count <= 6 ? "grid-cols-2" : "grid-cols-3",
          )}
          stagger={0.05}
        >
          {matches.map((m) => (
            <StaggerItem key={m.id} className="flex">
              <Scorebug match={m} className="w-full" />
            </StaggerItem>
          ))}
        </StaggerReveal>
      )}
    </section>
  );
}

/** Holding state shown when no matches are currently live. */
function EmptyState() {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center">
      <GlassPanel
        variant="heavy"
        glow="none"
        className="flex flex-col items-center gap-lg rounded-panel px-[96px] py-[64px] text-center"
      >
        <span className="flex h-[96px] w-[96px] items-center justify-center rounded-full bg-[rgba(255,255,255,0.05)] shadow-e2">
          <Radio className="h-[48px] w-[48px] text-ink-faint" aria-hidden />
        </span>
        <div className="flex flex-col gap-sm">
          <h2 className="font-display text-display-2 font-semibold uppercase leading-none text-ink-soft text-scrim">
            No Matches Live
          </h2>
          <p className="font-condensed text-body-lg uppercase tracking-[0.06em] text-ink-mute">
            Stand by — kickoff is coming up
          </p>
        </div>
      </GlassPanel>
    </div>
  );
}
