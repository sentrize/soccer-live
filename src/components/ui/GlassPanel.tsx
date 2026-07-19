"use client";

import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface GlassPanelProps {
  variant?: "glass" | "heavy" | "chip" | "neon";
  glow?: "blue" | "gold" | "green" | "none";
  className?: string;
  children?: ReactNode;
  style?: CSSProperties;
}

const VARIANT_CLASS: Record<NonNullable<GlassPanelProps["variant"]>, string> = {
  glass: "glass",
  heavy: "glass-heavy",
  chip: "glass-chip",
  neon: "glass-neon",
};

const GLOW_CLASS: Record<NonNullable<GlassPanelProps["glow"]>, string> = {
  blue: "shadow-glow-blue",
  gold: "shadow-glow-gold",
  green: "shadow-glow-green",
  none: "",
};

/** Broadcast glass surface. Wraps content in one of the design-system glass recipes. */
export function GlassPanel({
  variant = "glass",
  glow = "none",
  className,
  children,
  style,
}: GlassPanelProps) {
  return (
    <div className={cn(VARIANT_CLASS[variant], GLOW_CLASS[glow], className)} style={style}>
      {children}
    </div>
  );
}
