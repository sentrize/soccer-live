"use client";

import { useEffect, useMemo, useState } from "react";
import { LayoutGrid, Layers } from "lucide-react";
import { useGroups } from "@/lib/data/hooks";
import type { GroupTable } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GlassPanel, SectionTitle, Kicker, StaggerReveal, StaggerItem } from "@/components/ui";
import { GroupTableCard } from "@/components/broadcast/GroupTableCard";

/** How many group tables fit the 2x2 stage grid at once. */
const VISIBLE = 4;

/**
 * GroupTablesScene — a 2×2 grid of GroupTableCard.
 *
 * When more than 4 groups exist we show a rotating window of 4, advanced by a
 * stable index derived from the current wall-clock minute so the on-air feed
 * cycles through every group over time without re-rendering mid-minute.
 */
export default function GroupTablesScene() {
  const groups = useGroups();

  // Stable "minute" tick: recomputed once per minute, drives the rotation
  // window so all 12 groups get airtime. Cleaned up on unmount.
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60_000));
  useEffect(() => {
    const id = setInterval(() => {
      setMinute(Math.floor(Date.now() / 60_000));
    }, 15_000);
    return () => clearInterval(id);
  }, []);

  const total = groups?.length ?? 0;

  // Pick the 4 groups to show. If ≤4, show them all; otherwise rotate a window
  // of 4 by a page index derived from the minute (stable within a minute).
  const { visible, pageCount, pageIndex } = useMemo(() => {
    if (total === 0) {
      return { visible: [] as GroupTable[], pageCount: 0, pageIndex: 0 };
    }
    if (total <= VISIBLE) {
      return { visible: groups.slice(), pageCount: 1, pageIndex: 0 };
    }
    const pages = Math.ceil(total / VISIBLE);
    const page = ((minute % pages) + pages) % pages;
    const start = page * VISIBLE;
    // Wrap so the final page still shows a full grid of 4.
    const window: GroupTable[] = [];
    for (let i = 0; i < VISIBLE; i++) {
      window.push(groups[(start + i) % total]);
    }
    return { visible: window, pageCount: pages, pageIndex: page };
  }, [groups, total, minute]);

  return (
    <section className="flex h-full w-full flex-col px-[96px] py-[24px]">
      {/* Scene header */}
      <div className="mb-lg flex items-end justify-between gap-lg">
        <SectionTitle
          kicker="Group Stage"
          title="Group Tables"
          icon={LayoutGrid}
          accent="gold"
        />
        {pageCount > 1 && (
          <div className="flex items-center gap-md">
            <Kicker color="mute" className="flex items-center gap-[6px]">
              <Layers className="h-[16px] w-[16px] text-blue-electric" strokeWidth={2.5} />
              Groups {pageIndex * VISIBLE + 1}
              {"–"}
              {Math.min(pageIndex * VISIBLE + VISIBLE, total)} of {total}
            </Kicker>
            <div className="flex items-center gap-[6px]" aria-hidden>
              {Array.from({ length: pageCount }).map((_, i) => (
                <span
                  key={i}
                  className={cn(
                    "h-[6px] rounded-full transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
                    i === pageIndex
                      ? "w-[28px] bg-[image:var(--grad-gold)] shadow-gold-bar"
                      : "w-[6px] bg-white/20",
                  )}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Body: 2×2 grid, or a tasteful empty state while data warms up. */}
      {visible.length === 0 ? (
        <EmptyState />
      ) : (
        <StaggerReveal
          stagger={0.08}
          className="grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-lg"
        >
          {visible.map((group, i) => (
            <StaggerItem
              key={`${group.group}-${pageIndex}-${i}`}
              className="flex min-h-0 min-w-0"
            >
              <div className="flex min-h-0 w-full flex-col">
                <GroupTableCard group={group} />
              </div>
            </StaggerItem>
          ))}
        </StaggerReveal>
      )}
    </section>
  );
}

/** Loading / empty placeholder shown before the first snapshot has groups. */
function EmptyState() {
  return (
    <div className="grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-lg">
      {Array.from({ length: VISIBLE }).map((_, i) => (
        <GlassPanel
          key={i}
          variant="heavy"
          className="flex flex-col items-center justify-center gap-md rounded-card border border-white/[0.06]"
        >
          <span
            className="h-[28px] w-[28px] animate-spin rounded-full border-[3px] border-white/10 border-t-gold"
            aria-hidden
          />
          <Kicker color="mute">Loading Standings</Kicker>
        </GlassPanel>
      ))}
    </div>
  );
}
