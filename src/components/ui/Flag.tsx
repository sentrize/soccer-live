"use client";

import { useState } from "react";
import type { Team } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface FlagProps {
  team: Team;
  size?: number;
  rounded?: boolean;
  className?: string;
}

/** Team flag <img> from team.flag. Hides itself gracefully if the image fails to load. */
export function Flag({ team, size = 32, rounded = true, className }: FlagProps) {
  const [failed, setFailed] = useState(false);

  if (failed) return null;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={team.flag}
      alt={team.name}
      width={size}
      height={Math.round(size * 0.68)}
      onError={() => setFailed(true)}
      className={cn(
        "inline-block object-cover ring-1 ring-[rgba(255,255,255,0.14)]",
        rounded ? "rounded-[4px]" : "",
        className,
      )}
      style={{ width: size, height: Math.round(size * 0.68) }}
    />
  );
}
