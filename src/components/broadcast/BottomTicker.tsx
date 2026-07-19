"use client";

import { Fragment } from "react";
import {
  Zap,
  ArrowLeftRight,
  Cross,
  BadgeCheck,
  CloudRain,
  Bell,
  Timer,
  Newspaper,
  type LucideIcon,
} from "lucide-react";
import type { Match, NewsItem, NewsCategory } from "@/lib/types";
import { Flag } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface BottomTickerProps {
  news: NewsItem[];
  liveMatches: Match[];
}

/** Per-category visual treatment: label, accent classes, icon. */
const CATEGORY_META: Record<
  NewsCategory,
  { label: string; icon: LucideIcon; dot: string; text: string }
> = {
  BREAKING: { label: "BREAKING", icon: Zap, dot: "bg-danger shadow-glow-red", text: "text-danger" },
  TRANSFER: {
    label: "TRANSFER",
    icon: ArrowLeftRight,
    dot: "bg-purple-neon shadow-glow-purple",
    text: "text-purple-neon",
  },
  INJURY: { label: "INJURY", icon: Cross, dot: "bg-card-yellow", text: "text-card-yellow" },
  OFFICIAL: {
    label: "OFFICIAL",
    icon: BadgeCheck,
    dot: "bg-blue-electric shadow-glow-blue",
    text: "text-blue-electric",
  },
  WEATHER: { label: "WEATHER", icon: CloudRain, dot: "bg-silver", text: "text-silver" },
  MATCH_ALERT: { label: "ALERT", icon: Bell, dot: "bg-gold shadow-glow-gold", text: "text-gold" },
  KICKOFF: {
    label: "KICKOFF",
    icon: Timer,
    dot: "bg-live shadow-glow-green",
    text: "text-live neon-green",
  },
};

/** Hard bound so a runaway feed can never blow up the DOM / marquee width. */
const MAX_NEWS = 24;
const MAX_LIVE = 16;

/** One breaking-news cell, colored by category. */
function NewsCell({ item }: { item: NewsItem }) {
  const meta = CATEGORY_META[item.category] ?? {
    label: "NEWS",
    icon: Newspaper,
    dot: "bg-ink-mute",
    text: "text-ink-mute",
  };
  const Icon = meta.icon;
  return (
    <span className="inline-flex items-center gap-md">
      <span
        className={cn(
          "inline-flex items-center gap-xs rounded-chip px-md py-xs",
          "glass-chip font-condensed text-label uppercase tracking-[0.08em] leading-none",
          meta.text,
        )}
      >
        <Icon size={16} strokeWidth={2.5} aria-hidden />
        {meta.label}
      </span>
      <span className="text-ticker font-ui text-ink-soft">{item.text}</span>
    </span>
  );
}

/** One live-score cell: HOME code + flag, score, flag + AWAY code, minute chip. */
function ScoreCell({ match }: { match: Match }) {
  const { home, away, score } = match;
  const minuteLabel =
    match.status === "HALFTIME"
      ? "HT"
      : match.status === "PENALTIES"
        ? "PENS"
        : match.status === "EXTRA_TIME"
          ? `${match.minute}' ET`
          : `${match.minute}'`;

  return (
    <span className="inline-flex items-center gap-sm">
      <span className="inline-flex items-center gap-xs">
        <span className="live-dot" aria-hidden />
        <span className="font-display font-semibold uppercase tracking-[0.02em] text-ink-soft">
          {home.code}
        </span>
        <Flag team={home} size={26} />
      </span>
      <span className="tabular font-stat text-h3 text-ink px-xs">
        {score.home}
        <span className="text-ink-faint px-xs">-</span>
        {score.away}
      </span>
      <span className="inline-flex items-center gap-xs">
        <Flag team={away} size={26} />
        <span className="font-display font-semibold uppercase tracking-[0.02em] text-ink-soft">
          {away.code}
        </span>
      </span>
      <span className="tabular font-condensed text-label uppercase tracking-[0.08em] text-live neon-green leading-none">
        {minuteLabel}
      </span>
    </span>
  );
}

/** A neon separator diamond between ticker items. */
function Separator() {
  return (
    <span className="inline-flex items-center px-lg text-gold/50" aria-hidden>
      <span className="block h-[6px] w-[6px] rotate-45 rounded-[1px] bg-gold shadow-glow-gold" />
    </span>
  );
}

/**
 * BottomTicker — h=72 infinite marquee interleaving breaking news (colored by
 * category) with live scores. Content is duplicated once so the CSS
 * `animate-ticker` (translateX 0 → -50%) produces a seamless loop. Presentational:
 * data arrives via props only; no timers, listeners, or state to clean up.
 */
export function BottomTicker({ news, liveMatches }: BottomTickerProps) {
  const boundedNews = news.slice(0, MAX_NEWS);
  const boundedLive = liveMatches.slice(0, MAX_LIVE);

  // Interleave news and live scores into a single stable sequence.
  const items: Array<
    { kind: "news"; key: string; item: NewsItem } | { kind: "score"; key: string; match: Match }
  > = [];
  const max = Math.max(boundedNews.length, boundedLive.length);
  for (let i = 0; i < max; i++) {
    if (i < boundedNews.length) {
      const n = boundedNews[i];
      items.push({ kind: "news", key: `news-${n.id}`, item: n });
    }
    if (i < boundedLive.length) {
      const m = boundedLive[i];
      items.push({ kind: "score", key: `score-${m.id}`, match: m });
    }
  }

  const hasContent = items.length > 0;

  // One rendered copy of the full sequence, joined by separators.
  const renderRun = (runKey: string) => (
    <div className="flex shrink-0 items-center" aria-hidden={runKey === "b"}>
      {items.map((it) => (
        <Fragment key={`${runKey}-${it.key}`}>
          <div className="flex items-center px-lg">
            {it.kind === "news" ? <NewsCell item={it.item} /> : <ScoreCell match={it.match} />}
          </div>
          <Separator />
        </Fragment>
      ))}
    </div>
  );

  return (
    <div
      className={cn(
        "glass-heavy relative flex h-[72px] w-full items-center overflow-hidden",
        "border-t border-[rgba(255,255,255,0.08)]",
      )}
      role="marquee"
      aria-label="Live news and scores ticker"
    >
      {/* Fixed leading badge so the band always reads as a ticker even when empty. */}
      <div className="relative z-10 flex h-full shrink-0 items-center gap-sm bg-[image:var(--grad-live)] px-lg">
        <span className="live-dot" aria-hidden />
        <span className="font-display text-h3 font-bold uppercase tracking-[0.06em] text-void">
          LIVE
        </span>
      </div>

      {/* Scrolling lane. */}
      <div className="relative flex-1 overflow-hidden">
        {hasContent ? (
          <div className="flex w-max animate-ticker items-center whitespace-nowrap will-change-transform">
            {renderRun("a")}
            {renderRun("b")}
          </div>
        ) : (
          <div className="flex items-center px-lg">
            <span className="text-ticker font-ui text-ink-mute">
              Football World Cup Live — awaiting the next update…
            </span>
          </div>
        )}
      </div>

      {/* Edge fades so items dissolve in/out rather than clipping hard. */}
      <div className="pointer-events-none absolute inset-y-0 left-[120px] z-[5] w-16 bg-gradient-to-r from-void to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-[5] w-16 bg-gradient-to-l from-void to-transparent" />
    </div>
  );
}
