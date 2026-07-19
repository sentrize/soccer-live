"use client";

import type { Team } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface TeamNameProps {
  team: Team;
  variant?: "full" | "short" | "code";
  className?: string;
}

/** Renders a team's name by variant: full name, short name, or 3-letter code. */
export function TeamName({ team, variant = "full", className }: TeamNameProps) {
  const label =
    variant === "code" ? team.code : variant === "short" ? team.shortName : team.name;

  return (
    <span
      className={cn(
        "font-display font-semibold uppercase tracking-[0.02em] text-ink-soft",
        variant === "code" && "tabular",
        className,
      )}
    >
      {label}
    </span>
  );
}
