"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  BadgeCheck,
  CloudRain,
  Newspaper,
  PlayCircle,
  Timer,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { NewsCategory, NewsItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GlassPanel, SectionTitle, StaggerItem, StaggerReveal } from "@/components/ui";

export interface NewsPanelProps {
  news: NewsItem[];
}

interface CategoryStyle {
  label: string;
  icon: LucideIcon;
  /** chip background/border/text classes */
  chip: string;
  /** left rail accent (news item spine) */
  rail: string;
  /** icon tint */
  tint: string;
}

const CATEGORY: Record<NewsCategory, CategoryStyle> = {
  BREAKING: {
    label: "Breaking",
    icon: Zap,
    chip: "border-live/45 bg-live/15 text-live",
    rail: "bg-live shadow-glow-green",
    tint: "text-live",
  },
  MATCH_ALERT: {
    label: "Match Alert",
    icon: AlertTriangle,
    chip: "border-gold/45 bg-gold/15 text-gold",
    rail: "bg-gold shadow-gold-bar",
    tint: "text-gold",
  },
  KICKOFF: {
    label: "Kick-off",
    icon: PlayCircle,
    chip: "border-blue-electric/45 bg-blue-electric/15 text-blue-electric",
    rail: "bg-blue-electric shadow-glow-blue",
    tint: "text-blue-electric",
  },
  TRANSFER: {
    label: "Transfer",
    icon: ArrowLeftRight,
    chip: "border-purple-neon/45 bg-purple-neon/15 text-purple-neon",
    rail: "bg-purple-neon shadow-glow-purple",
    tint: "text-purple-neon",
  },
  INJURY: {
    label: "Injury",
    icon: AlertTriangle,
    chip: "border-danger/45 bg-danger/15 text-danger",
    rail: "bg-danger shadow-glow-red",
    tint: "text-danger",
  },
  OFFICIAL: {
    label: "Official",
    icon: BadgeCheck,
    chip: "border-silver/45 bg-silver/12 text-silver",
    rail: "bg-silver",
    tint: "text-silver",
  },
  WEATHER: {
    label: "Weather",
    icon: CloudRain,
    chip: "border-blue-core/45 bg-blue-core/15 text-blue-electric",
    rail: "bg-blue-core shadow-glow-blue",
    tint: "text-blue-electric",
  },
};

/** Category style with a safe fallback for any unmapped value. */
function styleFor(category: NewsCategory): CategoryStyle {
  return CATEGORY[category] ?? CATEGORY.OFFICIAL;
}

/** Compact relative time, e.g. "now", "45s", "12m", "3h", "2d". */
function relativeTime(iso: string, now: number): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diffSec = Math.max(0, Math.round((now - then) / 1000));
  if (diffSec < 5) return "now";
  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d`;
}

/**
 * Vertical breaking-news feed: each NewsItem carries a category color chip,
 * headline, and live relative timestamp. Presentational — data via props only.
 * Relative times resolve on the client (post-mount) to avoid hydration drift
 * and refresh on a single shared 1s interval that is cleaned up on unmount.
 */
export function NewsPanel({ news }: NewsPanelProps) {
  // `null` until mounted so SSR and first client render agree (no timestamps),
  // then a single interval drives every row's relative time.
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <GlassPanel
      variant="heavy"
      className="flex h-full w-full flex-col gap-lg rounded-panel p-lg"
    >
      <SectionTitle title="Newswire" kicker="Latest" icon={Newspaper} accent="gold" />

      <StaggerReveal className="flex min-h-0 flex-1 flex-col gap-sm overflow-hidden" stagger={0.05}>
        {news.map((item) => {
          const style = styleFor(item.category);
          const Icon = style.icon;
          const rel = now === null ? "" : relativeTime(item.timestamp, now);
          const isBreaking = item.category === "BREAKING";

          return (
            <StaggerItem key={item.id}>
              <article
                className={cn(
                  "relative flex items-start gap-md overflow-hidden rounded-card px-md py-sm pl-lg",
                  "transition-colors",
                  isBreaking
                    ? "glass-neon border border-[rgba(46,229,157,0.28)] shadow-glow-green"
                    : "glass-chip",
                )}
              >
                {/* Category accent spine */}
                <span
                  className={cn(
                    "absolute inset-y-0 left-0 w-[4px] rounded-r-chip",
                    style.rail,
                    isBreaking && "animate-live-pulse",
                  )}
                  aria-hidden
                />

                {/* Icon disc */}
                <span
                  className={cn(
                    "mt-[2px] flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full glass-chip",
                    style.tint,
                  )}
                  aria-hidden
                >
                  <Icon className="h-[20px] w-[20px]" />
                </span>

                {/* Body */}
                <div className="flex min-w-0 flex-1 flex-col gap-[6px]">
                  <div className="flex items-center gap-sm">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-chip border px-[8px] py-[3px]",
                        "font-condensed text-caption uppercase tracking-[0.09em] leading-none",
                        style.chip,
                      )}
                    >
                      {style.label}
                    </span>

                    {/* Relative time */}
                    <span
                      className="ml-auto flex shrink-0 items-center gap-[4px] text-ink-faint"
                      title={item.timestamp}
                    >
                      <Timer className="h-[14px] w-[14px]" aria-hidden />
                      <time
                        dateTime={item.timestamp}
                        className="tabular font-stat text-caption font-medium leading-none text-ink-mute"
                      >
                        {rel}
                      </time>
                    </span>
                  </div>

                  <p
                    className={cn(
                      "font-condensed text-body leading-tight",
                      isBreaking ? "text-ink text-scrim" : "text-ink-soft",
                    )}
                  >
                    {item.text}
                  </p>
                </div>
              </article>
            </StaggerItem>
          );
        })}

        {news.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-xl">
            <span className="font-condensed text-body uppercase tracking-[0.08em] text-ink-faint">
              No headlines
            </span>
          </div>
        ) : null}
      </StaggerReveal>
    </GlassPanel>
  );
}
