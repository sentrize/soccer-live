"use client";

import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Flag, TeamName } from "@/components/ui";

const BROADCAST_EASE = [0.16, 1, 0.3, 1] as const;
const OVERSHOOT_EASE = [0.34, 1.56, 0.64, 1] as const;

/** Backdrop wash that dims the stage behind the celebration. */
const backdropVariants: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.35, ease: BROADCAST_EASE } },
  exit: { opacity: 0, transition: { duration: 0.5, ease: BROADCAST_EASE } },
};

/** Content group entrance/exit. */
const contentVariants: Variants = {
  hidden: { opacity: 0, scale: 0.9 },
  show: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.5, ease: BROADCAST_EASE, staggerChildren: 0.08, delayChildren: 0.1 },
  },
  exit: {
    opacity: 0,
    scale: 1.06,
    transition: { duration: 0.45, ease: BROADCAST_EASE },
  },
};

/** Each stacked line rises + unblurs into place. */
const lineVariants: Variants = {
  hidden: { opacity: 0, y: 40, filter: "blur(10px)" },
  show: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.55, ease: OVERSHOOT_EASE },
  },
};

/**
 * GoalOverlay — self-contained full-stage goal celebration.
 *
 * Reads the celebration payload from the store (`s.goal`) and, while present,
 * layers a cinematic "GOAL!" burst above everything. The director loop clears
 * `goal` on its own timer, so AnimatePresence handles the animated exit and the
 * component simply returns null when there is no goal to show.
 */
export function GoalOverlay() {
  const goal = useStore((s) => s.goal);
  const reduced = useReducedMotion();

  // Derive the scoring team + colors from the payload's match (stable per goal).
  const view = useMemo(() => {
    if (!goal) return null;
    const team = goal.team === "home" ? goal.match.home : goal.match.away;
    const opponent = goal.team === "home" ? goal.match.away : goal.match.home;
    return {
      team,
      opponent,
      primary: team.primaryColor,
      secondary: team.secondaryColor,
      scorer: goal.scorer,
      minute: goal.minute,
      score: goal.match.score,
    };
  }, [goal]);

  return (
    <AnimatePresence>
      {goal && view && (
        <motion.div
          key={`${goal.matchId}-${goal.at}`}
          variants={backdropVariants}
          initial="hidden"
          animate="show"
          exit="exit"
          className="pointer-events-none fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden"
          aria-live="assertive"
          role="status"
        >
          {/* Team-colored radial wash + vignette. */}
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(ellipse 120% 90% at 50% 46%, ${hexToRgba(
                view.primary,
                0.42,
              )} 0%, ${hexToRgba(view.secondary, 0.22)} 42%, rgba(3,5,12,0.86) 100%)`,
            }}
          />
          <div className="absolute inset-0 bg-[image:var(--vignette)]" />

          {/* Sweeping color bands from the scoring team. */}
          {!reduced && (
            <>
              <motion.div
                aria-hidden
                className="absolute left-0 top-0 h-full w-[46%] mix-blend-screen"
                style={{
                  background: `linear-gradient(105deg, ${hexToRgba(view.primary, 0.5)} 0%, transparent 78%)`,
                }}
                initial={{ x: "-100%" }}
                animate={{ x: "0%" }}
                exit={{ x: "-100%" }}
                transition={{ duration: 0.7, ease: BROADCAST_EASE }}
              />
              <motion.div
                aria-hidden
                className="absolute right-0 top-0 h-full w-[46%] mix-blend-screen"
                style={{
                  background: `linear-gradient(255deg, ${hexToRgba(view.secondary, 0.5)} 0%, transparent 78%)`,
                }}
                initial={{ x: "100%" }}
                animate={{ x: "0%" }}
                exit={{ x: "100%" }}
                transition={{ duration: 0.7, ease: BROADCAST_EASE }}
              />
            </>
          )}

          {/* Radiating pulse rings behind the word. */}
          {!reduced &&
            [0, 1, 2].map((i) => (
              <motion.div
                key={i}
                aria-hidden
                className="absolute rounded-full border-2"
                style={{
                  width: 520,
                  height: 520,
                  borderColor: hexToRgba(view.primary, 0.5),
                }}
                initial={{ scale: 0.3, opacity: 0.6 }}
                animate={{ scale: 2.4, opacity: 0 }}
                transition={{
                  duration: 2.2,
                  ease: "easeOut",
                  repeat: Infinity,
                  delay: i * 0.6,
                }}
              />
            ))}

          {/* Celebration content, title-safe within the 1920x1080 stage. */}
          <motion.div
            variants={contentVariants}
            className="relative flex flex-col items-center px-[96px] py-[54px] text-center"
          >
            <motion.p
              variants={lineVariants}
              className="font-hud text-h2 uppercase tracking-[0.5em] text-gold-glow neon-gold"
            >
              Goal
            </motion.p>

            {/* Giant neon-gold GOAL! */}
            <motion.h1
              variants={lineVariants}
              className="font-display font-bold uppercase leading-[0.82] neon-gold text-gold"
              style={{
                fontSize: 340,
                letterSpacing: "0.01em",
                textShadow:
                  "0 0 30px rgba(245,197,66,0.9), 0 0 80px rgba(245,197,66,0.55), 0 0 160px rgba(245,197,66,0.35)",
              }}
            >
              GOAL!
            </motion.h1>

            {/* Scoring team + running score. */}
            <motion.div
              variants={lineVariants}
              className="mt-[8px] flex items-center gap-[24px]"
            >
              <span
                className="h-[52px] w-[10px] rounded-full"
                style={{
                  backgroundColor: view.primary,
                  boxShadow: `0 0 24px ${hexToRgba(view.primary, 0.9)}`,
                }}
              />
              <Flag team={view.team} size={72} className="ring-2" />
              <TeamName
                team={view.team}
                variant="full"
                className="text-display-2 text-ink"
              />
              <span className="tabular font-stat text-display-1 text-gold">
                {view.score.home}
                <span className="mx-[10px] text-ink-mute">-</span>
                {view.score.away}
              </span>
            </motion.div>

            {/* Scorer + minute. */}
            {(view.scorer || view.minute != null) && (
              <motion.div
                variants={lineVariants}
                className="mt-[22px] flex items-center gap-[18px]"
              >
                {view.scorer && (
                  <span className="font-condensed text-stat-lg font-semibold uppercase tracking-[0.04em] text-ink">
                    {view.scorer}
                  </span>
                )}
                {view.minute != null && (
                  <span
                    className={cn(
                      "tabular font-stat text-stat-lg font-bold text-gold-glow",
                      view.scorer && "border-l border-[rgba(255,255,255,0.2)] pl-[18px]",
                    )}
                  >
                    {view.minute}&apos;
                  </span>
                )}
              </motion.div>
            )}

            <motion.p
              variants={lineVariants}
              className="mt-[18px] font-ui text-body-lg uppercase tracking-[0.22em] text-ink-mute"
            >
              vs <TeamName team={view.opponent} variant="short" className="text-body-lg text-ink-soft" />
              <span className="mx-[14px] text-ink-faint">|</span>
              {goal.match.competition}
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Parse a #rrggbb / #rgb hex string into an rgba() css color with the given alpha. */
function hexToRgba(hex: string, alpha: number): string {
  let h = hex.replace("#", "").trim();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const int = Number.parseInt(h, 16);
  if (!Number.isFinite(int) || h.length !== 6) {
    return `rgba(245,197,66,${alpha})`;
  }
  const r = (int >> 16) & 255;
  const g = (int >> 8) & 255;
  const b = int & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}
