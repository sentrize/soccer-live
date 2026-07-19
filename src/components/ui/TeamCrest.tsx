"use client";

import { useState } from "react";
import type { Team } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface TeamCrestProps {
  team: Team;
  size?: number;
  className?: string;
}

/** Team crest/logo <img> from team.logo. Falls back to the 3-letter code chip on error or when absent. */
export function TeamCrest({ team, size = 48, className }: TeamCrestProps) {
  const [failed, setFailed] = useState(false);
  const showFallback = failed || !team.logo;

  if (showFallback) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-chip glass-chip",
          "font-stat font-bold uppercase tabular text-ink-soft",
          className,
        )}
        style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
        aria-label={team.name}
      >
        {team.code}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={team.logo}
      alt={team.name}
      width={size}
      height={size}
      onError={() => setFailed(true)}
      className={cn("inline-block object-contain", className)}
      style={{ width: size, height: size }}
    />
  );
}
