"use client";

import { useMemo } from "react";
import { Trophy, GitBranch } from "lucide-react";
import { useBracket } from "@/lib/data/hooks";
import { BracketView } from "@/components/broadcast/BracketView";
import {
  GlassPanel,
  Kicker,
  StaggerReveal,
  StaggerItem,
} from "@/components/ui";
import { cn } from "@/lib/utils";

/**
 * BracketScene — "ROAD TO THE FINAL"
 * Full-bleed knockout bracket (R16 → QF → SF → Final + 3rd place) for the
 * 24/7 broadcast. Fills the content band between the 96px header and 72px
 * ticker. Title-safe header on top, BracketView fills the rest edge-to-edge.
 */
export default function BracketScene() {
  const bracket = useBracket();

  // Guard: hooks may seed empty on the very first frames.
  const hasTies = useMemo(() => {
    if (!bracket) return false;
    return (
      (bracket.roundOf16?.length ?? 0) > 0 ||
      (bracket.quarterFinals?.length ?? 0) > 0 ||
      (bracket.semiFinals?.length ?? 0) > 0 ||
      !!bracket.final ||
      !!bracket.thirdPlace
    );
  }, [bracket]);

  return (
    <div className="relative flex h-full w-full flex-col px-[96px] py-[24px]">
      {/* Ambient stage glow — bleeds behind the tree, title-safe content on top */}
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{ backgroundImage: "var(--glow-hero)" }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: "var(--vignette)" }}
        aria-hidden
      />

      <StaggerReveal
        stagger={0.08}
        className="relative flex h-full min-h-0 w-full flex-col gap-lg"
      >
        {/* Title bar */}
        <StaggerItem>
          <div className="flex items-center justify-between gap-lg">
            <div className="flex flex-col gap-xs">
              <Kicker color="silver" className="text-[15px]">
                Knockout Stage
              </Kicker>
              <div className="flex items-center gap-md">
                <span
                  className="h-[46px] w-[5px] rounded-chip bg-[image:var(--grad-gold)] shadow-gold-bar"
                  aria-hidden
                />
                <GitBranch
                  className="h-[38px] w-[38px] text-gold neon-gold"
                  aria-hidden
                />
                <h1 className="font-display text-display-1 font-bold uppercase leading-none text-ink text-scrim">
                  Road to the Final
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-sm">
              <Trophy
                className="h-[34px] w-[34px] text-gold neon-gold animate-float-slow"
                aria-hidden
              />
              <Kicker color="gold" className="text-[18px]">
                Lift the Trophy
              </Kicker>
            </div>
          </div>
        </StaggerItem>

        {/* The bracket tree (or a tasteful empty state) */}
        <StaggerItem className="min-h-0 flex-1">
          {hasTies ? (
            <GlassPanel
              variant="heavy"
              className={cn(
                "relative h-full w-full overflow-hidden rounded-panel",
                "border border-[rgba(255,255,255,0.08)]",
              )}
            >
              {/*
                BracketView applies its own title-safe padding (px-safe-x
                py-as-y). We pull it flush inside this panel so the tree reads
                full-bleed while still respecting title-safe on the outer scene.
              */}
              <div className="absolute inset-0 -mx-[80px]">
                <BracketView bracket={bracket} />
              </div>
            </GlassPanel>
          ) : (
            <GlassPanel
              variant="heavy"
              glow="gold"
              className="flex h-full w-full flex-col items-center justify-center gap-lg rounded-panel border border-[rgba(214,178,102,0.25)]"
            >
              <Trophy
                className="h-[92px] w-[92px] text-gold neon-gold animate-float-slow"
                aria-hidden
              />
              <div className="flex flex-col items-center gap-sm text-center">
                <h2 className="font-display text-display-2 font-semibold uppercase leading-none text-ink text-scrim">
                  Bracket To Be Confirmed
                </h2>
                <p className="font-condensed text-h3 uppercase tracking-[0.06em] text-ink-mute">
                  The knockout draw is set once the group stage concludes
                </p>
              </div>
            </GlassPanel>
          )}
        </StaggerItem>
      </StaggerReveal>
    </div>
  );
}
