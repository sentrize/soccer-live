"use client";

import { motion } from "framer-motion";
import { Trophy } from "lucide-react";
import type { GroupTable, StandingRow } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Flag, FormDots, GlassPanel, Kicker, QualBadge, TeamName } from "@/components/ui";

export interface GroupTableCardProps {
  group: GroupTable;
}

/** Numeric standing keys rendered as columns. */
type StatKey =
  | "played"
  | "won"
  | "draw"
  | "lost"
  | "goalsFor"
  | "goalsAgainst"
  | "goalDifference"
  | "points";

interface StatColumn {
  key: StatKey;
  label: string;
  strong?: boolean;
}

/** Column headers for the standings grid (excluding the leading rank/team column). */
const STAT_COLUMNS: StatColumn[] = [
  { key: "played", label: "P" },
  { key: "won", label: "W" },
  { key: "draw", label: "D" },
  { key: "lost", label: "L" },
  { key: "goalsFor", label: "GF" },
  { key: "goalsAgainst", label: "GA" },
  { key: "goalDifference", label: "GD" },
  { key: "points", label: "PTS", strong: true },
];

/**
 * GroupTableCard — one World Cup group standings table.
 * Header "GROUP X", columns P W D L GF GA GD PTS + form dots + qual badge.
 * Framer layout-animated rows; top two (qualified) positions highlighted gold.
 */
export function GroupTableCard({ group }: GroupTableCardProps) {
  // Group label is "Group A" — surface just the letter for the display header.
  const groupLetter = group.group.replace(/group/i, "").trim();

  return (
    <GlassPanel
      variant="heavy"
      className={cn(
        "flex flex-col overflow-hidden rounded-card",
        "border border-white/[0.06] px-lg py-md",
      )}
    >
      {/* Header */}
      <div className="mb-md flex items-baseline justify-between gap-md">
        <div className="flex items-baseline gap-sm">
          <Kicker color="gold">Group</Kicker>
          <h3 className="font-display text-h2 font-bold uppercase leading-none tracking-[0.04em] text-ink">
            {groupLetter || group.group}
          </h3>
        </div>
        <Kicker color="mute" className="flex items-center gap-[6px]">
          <Trophy className="h-[16px] w-[16px] text-gold" strokeWidth={2.5} />
          Standings
        </Kicker>
      </div>

      {/* Column header row */}
      <div
        className={cn(
          "grid items-center gap-x-sm border-b border-white/[0.08] pb-xs",
          "font-condensed text-caption uppercase tracking-[0.06em] text-ink-faint",
        )}
        style={{ gridTemplateColumns: GRID_TEMPLATE }}
      >
        <span className="pl-[2px] text-left">#</span>
        <span className="text-left">Team</span>
        {STAT_COLUMNS.map((c) => (
          <span
            key={c.key}
            className={cn("text-right tabular", c.strong && "text-gold")}
          >
            {c.label}
          </span>
        ))}
        <span className="text-center">Form</span>
        <span className="text-right pr-[2px]">Qual</span>
      </div>

      {/* Rows */}
      <div className="flex flex-col">
        {group.rows.map((row, idx) => (
          <StandingRowLine key={row.teamId} row={row} index={idx} qualified={idx < 2} />
        ))}
      </div>
    </GlassPanel>
  );
}

/** Single animated standings row. */
function StandingRowLine({
  row,
  index,
  qualified,
}: {
  row: StandingRow;
  index: number;
  qualified: boolean;
}) {
  return (
    <motion.div
      layout
      transition={{ layout: { type: "spring", stiffness: 420, damping: 34 } }}
      className={cn(
        "relative grid items-center gap-x-sm py-[10px]",
        "border-b border-white/[0.04] last:border-b-0",
        "font-stat text-body-lg text-ink-soft",
        qualified && "bg-gold/[0.05]",
      )}
      style={{ gridTemplateColumns: GRID_TEMPLATE }}
    >
      {/* Gold rail marking a qualifying position */}
      {qualified && (
        <span
          aria-hidden
          className="absolute inset-y-[4px] left-0 w-[3px] rounded-full bg-[image:var(--grad-gold)] shadow-gold-bar"
        />
      )}

      {/* Rank */}
      <span
        className={cn(
          "pl-[6px] text-left tabular font-bold",
          qualified ? "text-gold" : "text-ink-mute",
        )}
      >
        {row.rank}
      </span>

      {/* Team: flag + code + name */}
      <div className="flex min-w-0 items-center gap-sm">
        <Flag team={row.team} size={30} />
        <TeamName
          team={row.team}
          variant="code"
          className={cn(
            "text-body-lg",
            qualified ? "text-ink" : "text-ink-soft",
          )}
        />
        <TeamName
          team={row.team}
          variant="short"
          className="hidden truncate text-body font-medium normal-case tracking-normal text-ink-mute xl:inline"
        />
      </div>

      {/* Numeric stat columns */}
      {STAT_COLUMNS.map((c) => {
        const value = row[c.key];
        const display =
          c.key === "goalDifference" && value > 0 ? `+${value}` : String(value);
        return (
          <span
            key={c.key}
            className={cn(
              "text-right tabular",
              c.strong
                ? cn("text-h3 font-bold", qualified ? "text-gold" : "text-ink")
                : "text-ink-soft",
            )}
          >
            {display}
          </span>
        );
      })}

      {/* Form dots */}
      <div className="flex justify-center">
        <FormDots form={row.form.slice(-5)} />
      </div>

      {/* Qualification badge */}
      <div className="flex justify-end pr-[2px]">
        <QualBadge status={row.qualification} />
      </div>
    </motion.div>
  );
}

/**
 * Shared grid template so the header and every row align perfectly.
 * # | Team | P W D L GF GA GD PTS | Form | Qual
 */
const GRID_TEMPLATE =
  "28px minmax(120px, 1fr) repeat(8, 40px) 148px 108px";
