"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface KickerProps {
  children: ReactNode;
  color?: "gold" | "blue" | "live" | "mute" | "silver";
  className?: string;
}

const COLOR_CLASS: Record<NonNullable<KickerProps["color"]>, string> = {
  gold: "text-gold",
  blue: "text-blue-electric",
  live: "text-live",
  mute: "text-ink-mute",
  silver: "text-silver",
};

/** Uppercase kicker label (Barlow Condensed, +0.08em tracking). */
export function Kicker({ children, color = "gold", className }: KickerProps) {
  return (
    <span
      className={cn(
        "font-condensed text-label uppercase tracking-[0.08em] leading-none",
        COLOR_CLASS[color],
        className,
      )}
    >
      {children}
    </span>
  );
}
