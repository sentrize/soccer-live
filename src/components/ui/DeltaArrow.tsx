"use client";

import { ChevronUp, ChevronDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DeltaArrowProps {
  dir: "up" | "down" | "same";
}

/** Rank/value delta chevron: up (green), down (red), same (mute). */
export function DeltaArrow({ dir }: DeltaArrowProps) {
  if (dir === "up") {
    return (
      <ChevronUp
        className={cn("inline-block h-[20px] w-[20px] text-live")}
        aria-label="up"
      />
    );
  }
  if (dir === "down") {
    return (
      <ChevronDown
        className={cn("inline-block h-[20px] w-[20px] text-danger")}
        aria-label="down"
      />
    );
  }
  return (
    <Minus
      className={cn("inline-block h-[20px] w-[20px] text-ink-faint")}
      aria-label="no change"
    />
  );
}
