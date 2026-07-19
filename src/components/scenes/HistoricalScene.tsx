"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Trophy, Goal, Sparkles, Crown, History } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  MOST_TITLES,
  ALL_TIME_SCORERS,
  DID_YOU_KNOW,
  type TitleCount,
  type AllTimeScorer,
} from "@/lib/history";
import {
  Kicker,
  SectionTitle,
  AnimatedNumber,
  StaggerReveal,
  StaggerItem,
} from "@/components/ui";

/**
 * HistoricalScene — World Cup historical records.
 *
 * Fills the content band between the 96px header and 72px ticker. Two glass
 * columns: "MOST TITLES" (nations ranked by trophies, gold hero for the
 * record-holder) and "ALL-TIME TOP SCORERS", plus a full-width rotating
 * "DID YOU KNOW" fact ribbon that cycles on a timer.
 *
 * Pure static seed data from `@/lib/history` — no data hooks. All arrays are
 * still guarded so the scene never crashes if a list is somehow empty.
 */
export default function HistoricalScene() {
  const reduced = useReducedMotion();

  // Titles sorted by trophy count (defensive copy — never mutate the seed).
  const titles = useMemo(
    () => [...MOST_TITLES].sort((a, b) => b.titles - a.titles).slice(0, 8),
    [],
  );
  const maxTitles = titles[0]?.titles ?? 0;

  // Scorers sorted by goals.
  const scorers = useMemo(
    () => [...ALL_TIME_SCORERS].sort((a, b) => b.goals - a.goals).slice(0, 7),
    [],
  );
  const maxGoals = scorers[0]?.goals ?? 0;

  // Rotating "Did You Know" fact.
  const facts = DID_YOU_KNOW;
  const [factIndex, setFactIndex] = useState(0);

  useEffect(() => {
    if (facts.length <= 1) return;
    const id = setInterval(() => {
      setFactIndex((i) => (i + 1) % facts.length);
    }, 7000);
    return () => clearInterval(id);
  }, [facts.length]);

  const hasData = titles.length > 0 || scorers.length > 0;

  if (!hasData) {
    return (
      <div className="flex h-full w-full items-center justify-center px-[96px] py-[24px]">
        <div className="glass-heavy flex flex-col items-center gap-lg rounded-panel px-3xl py-3xl text-center">
          <History className="h-[72px] w-[72px] text-gold opacity-70" aria-hidden />
          <div className="flex flex-col gap-sm">
            <Kicker color="gold">World Cup Archive</Kicker>
            <p className="font-display text-display-2 uppercase leading-none text-ink-soft">
              Records Loading
            </p>
          </div>
        </div>
      </div>
    );
  }

  const activeFact = facts[factIndex] ?? "";

  return (
    <div className="relative h-full w-full overflow-hidden px-[96px] py-[24px]">
      {/* Ambient gold/purple wash behind the archive. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(ellipse 60% 80% at 15% 30%, rgba(255,201,51,0.16) 0%, transparent 68%), radial-gradient(ellipse 60% 80% at 85% 30%, rgba(124,58,237,0.18) 0%, transparent 68%)",
        }}
      />

      <StaggerReveal className="relative flex h-full flex-col gap-lg" stagger={0.08}>
        {/* Scene header */}
        <StaggerItem>
          <div className="flex items-center gap-lg">
            <span className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-panel bg-[image:var(--grad-gold,linear-gradient(135deg,#FFDE7A_0%,#FFC933_45%,#E0A017_100%))] shadow-glow-gold">
              <Trophy className="h-[38px] w-[38px] text-[#3a2600]" aria-hidden />
            </span>
            <div className="flex flex-col gap-xs">
              <Kicker color="gold">World Cup Archive</Kicker>
              <h1 className="font-display text-display-1 uppercase leading-none tracking-[-0.01em] text-ink neon-gold">
                Hall of History
              </h1>
            </div>
          </div>
        </StaggerItem>

        {/* Two-column records: most titles + all-time scorers */}
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-lg">
          {/* MOST TITLES */}
          <StaggerItem className="min-h-0">
            <div className="glass-heavy flex h-full flex-col gap-md rounded-panel p-xl">
              <SectionTitle title="Most Titles" kicker="Champions" icon={Crown} accent="gold" />
              <StaggerReveal
                className="flex min-h-0 flex-1 flex-col justify-between gap-sm"
                stagger={0.05}
              >
                {titles.map((t, i) => (
                  <StaggerItem key={t.code} className="min-h-0 flex-1">
                    <TitleRow entry={t} rank={i + 1} maxTitles={maxTitles} />
                  </StaggerItem>
                ))}
              </StaggerReveal>
            </div>
          </StaggerItem>

          {/* ALL-TIME TOP SCORERS */}
          <StaggerItem className="min-h-0">
            <div className="glass-heavy flex h-full flex-col gap-md rounded-panel p-xl">
              <SectionTitle
                title="All-Time Top Scorers"
                kicker="Goal Kings"
                icon={Goal}
                accent="blue"
              />
              <StaggerReveal
                className="flex min-h-0 flex-1 flex-col justify-between gap-sm"
                stagger={0.05}
              >
                {scorers.map((s, i) => (
                  <StaggerItem key={s.name} className="min-h-0 flex-1">
                    <ScorerRow entry={s} rank={i + 1} maxGoals={maxGoals} />
                  </StaggerItem>
                ))}
              </StaggerReveal>
            </div>
          </StaggerItem>
        </div>

        {/* DID YOU KNOW — rotating fact ribbon */}
        <StaggerItem>
          <div className="glass-neon relative flex items-center gap-lg overflow-hidden rounded-panel px-xl py-lg shadow-glow-gold">
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(ellipse 90% 120% at 0% 50%, rgba(255,201,51,0.16) 0%, transparent 60%)",
              }}
            />
            <span className="relative flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-full bg-[rgba(255,201,51,0.12)] ring-1 ring-gold/40">
              <Sparkles className="h-[30px] w-[30px] text-gold" aria-hidden />
            </span>
            <div className="relative flex min-w-0 flex-1 flex-col gap-xs">
              <Kicker color="gold">Did You Know?</Kicker>
              <div className="relative min-h-[36px]">
                <AnimatePresence mode="wait">
                  <motion.p
                    key={factIndex}
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12, filter: "blur(6px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, y: -12, filter: "blur(6px)" }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                    className="font-ui text-body-lg leading-tight text-ink-soft text-scrim"
                  >
                    {activeFact}
                  </motion.p>
                </AnimatePresence>
              </div>
            </div>
            {/* Progress dots for the fact carousel */}
            <div className="relative hidden shrink-0 items-center gap-[6px] md:flex">
              {facts.map((_, i) => (
                <span
                  key={i}
                  aria-hidden
                  className={cn(
                    "h-[8px] rounded-full transition-all duration-500",
                    i === factIndex
                      ? "w-[24px] bg-gold shadow-gold-bar"
                      : "w-[8px] bg-[rgba(255,255,255,0.18)]",
                  )}
                />
              ))}
            </div>
          </div>
        </StaggerItem>
      </StaggerReveal>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Flag helper — history data carries iso2 codes, not full Team objects.      */
/* -------------------------------------------------------------------------- */

function HistoryFlag({
  iso2,
  name,
  size = 40,
  className,
}: {
  iso2: string;
  name: string;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const h = Math.round(size * 0.68);

  if (failed) {
    return (
      <span
        aria-label={name}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-[4px] bg-white/5 font-condensed text-caption uppercase text-ink-faint ring-1 ring-[rgba(255,255,255,0.14)]",
          className,
        )}
        style={{ width: size, height: h }}
      >
        {name.slice(0, 2)}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://flagcdn.com/w320/${iso2}.png`}
      alt={name}
      width={size}
      height={h}
      onError={() => setFailed(true)}
      className={cn(
        "inline-block shrink-0 rounded-[4px] object-cover ring-1 ring-[rgba(255,255,255,0.14)]",
        className,
      )}
      style={{ width: size, height: h }}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* Most-titles row                                                            */
/* -------------------------------------------------------------------------- */

function TitleRow({
  entry,
  rank,
  maxTitles,
}: {
  entry: TitleCount;
  rank: number;
  maxTitles: number;
}) {
  const pct = maxTitles > 0 ? Math.max(10, Math.round((entry.titles / maxTitles) * 100)) : 0;
  const isTop = rank === 1;

  return (
    <div
      className={cn(
        "flex h-full items-center gap-md rounded-card px-md py-sm",
        isTop
          ? "glass-neon shadow-glow-gold"
          : "glass-chip ring-1 ring-[rgba(255,255,255,0.08)]",
      )}
    >
      {/* Rank medallion */}
      <span
        className={cn(
          "flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full font-stat tabular text-stat leading-none",
          isTop && "bg-[image:var(--grad-gold,linear-gradient(135deg,#FFDE7A_0%,#FFC933_45%,#E0A017_100%))] text-[#3a2600] shadow-gold-bar",
          rank === 2 && "bg-silver/15 text-silver ring-1 ring-silver/40",
          rank === 3 && "bg-[#cd7f32]/15 text-[#e6a15a] ring-1 ring-[#cd7f32]/40",
          rank > 3 && "bg-white/5 text-ink-mute ring-1 ring-[rgba(255,255,255,0.12)]",
        )}
      >
        {rank}
      </span>

      <HistoryFlag iso2={entry.iso2} name={entry.team} size={44} />

      {/* Nation + trophy bar */}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-xs">
        <div className="flex min-w-0 items-baseline gap-sm">
          <span
            className={cn(
              "truncate font-display text-h3 font-semibold uppercase leading-none tracking-[0.01em]",
              isTop ? "text-ink neon-gold" : "text-ink-soft",
            )}
          >
            {entry.team}
          </span>
          <span className="font-condensed text-label uppercase tracking-[0.08em] text-ink-faint">
            {entry.code}
          </span>
        </div>
        <div className="relative h-[10px] w-full overflow-hidden rounded-chip bg-[rgba(255,255,255,0.06)]">
          <div
            className={cn(
              "h-full origin-left rounded-chip transition-[width] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
              isTop
                ? "bg-[image:var(--grad-gold,linear-gradient(135deg,#FFDE7A_0%,#FFC933_45%,#E0A017_100%))] shadow-gold-bar"
                : "bg-[image:var(--grad-electric,linear-gradient(90deg,#38BDF8_0%,#7C3AED_100%))]",
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Trophy count */}
      <div className="flex w-[92px] shrink-0 items-center justify-end gap-sm">
        <Trophy
          className={cn("h-[24px] w-[24px] shrink-0", isTop ? "text-gold" : "text-ink-mute")}
          aria-hidden
        />
        <AnimatedNumber
          value={entry.titles}
          className={cn("text-stat-lg font-stat leading-none", isTop ? "text-gold" : "text-ink")}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* All-time scorer row                                                        */
/* -------------------------------------------------------------------------- */

function ScorerRow({
  entry,
  rank,
  maxGoals,
}: {
  entry: AllTimeScorer;
  rank: number;
  maxGoals: number;
}) {
  const pct = maxGoals > 0 ? Math.max(10, Math.round((entry.goals / maxGoals) * 100)) : 0;
  const isTop = rank === 1;

  return (
    <div
      className={cn(
        "flex h-full items-center gap-md rounded-card px-md py-sm",
        isTop
          ? "glass-neon shadow-glow-blue"
          : "glass-chip ring-1 ring-[rgba(255,255,255,0.08)]",
      )}
    >
      {/* Rank medallion */}
      <span
        className={cn(
          "flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full font-stat tabular text-stat leading-none",
          isTop && "bg-blue-electric/20 text-blue-electric shadow-glow-blue-sm ring-1 ring-blue-electric/50",
          rank === 2 && "bg-silver/15 text-silver ring-1 ring-silver/40",
          rank === 3 && "bg-[#cd7f32]/15 text-[#e6a15a] ring-1 ring-[#cd7f32]/40",
          rank > 3 && "bg-white/5 text-ink-mute ring-1 ring-[rgba(255,255,255,0.12)]",
        )}
      >
        {rank}
      </span>

      <HistoryFlag iso2={entry.iso2} name={entry.team} size={44} />

      {/* Player + goal bar */}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-xs">
        <div className="flex min-w-0 items-baseline gap-sm">
          <span
            className={cn(
              "truncate font-display text-h3 font-semibold uppercase leading-none tracking-[0.01em]",
              isTop ? "text-ink neon-blue" : "text-ink-soft",
            )}
          >
            {entry.name}
          </span>
          <span className="shrink-0 font-stat tabular text-caption text-ink-faint">
            {entry.span}
          </span>
        </div>
        <div className="relative h-[10px] w-full overflow-hidden rounded-chip bg-[rgba(255,255,255,0.06)]">
          <div
            className={cn(
              "h-full origin-left rounded-chip bg-[image:var(--grad-electric,linear-gradient(90deg,#38BDF8_0%,#7C3AED_100%))] transition-[width] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
              isTop && "shadow-glow-blue-sm",
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Goal count */}
      <div className="flex w-[92px] shrink-0 items-center justify-end gap-sm">
        <Goal
          className={cn(
            "h-[24px] w-[24px] shrink-0",
            isTop ? "text-blue-electric" : "text-ink-mute",
          )}
          aria-hidden
        />
        <AnimatedNumber
          value={entry.goals}
          className={cn(
            "text-stat-lg font-stat leading-none",
            isTop ? "text-blue-electric" : "text-ink",
          )}
        />
      </div>
    </div>
  );
}
