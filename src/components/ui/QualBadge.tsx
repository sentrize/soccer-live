"use client";

import { cn } from "@/lib/utils";

export interface QualBadgeProps {
  status: "QUALIFIED" | "ADVANCING" | "PLAYOFF" | "ELIMINATED" | "NONE";
}

const STATUS_CONFIG: Record<
  QualBadgeProps["status"],
  { label: string; className: string }
> = {
  QUALIFIED: { label: "Qualified", className: "bg-live/15 text-live ring-live/40" },
  ADVANCING: { label: "Advancing", className: "bg-blue-electric/15 text-blue-electric ring-blue-electric/40" },
  PLAYOFF: { label: "Playoff", className: "bg-gold/15 text-gold ring-gold/40" },
  ELIMINATED: { label: "Eliminated", className: "bg-danger/15 text-danger ring-danger/40" },
  NONE: { label: "—", className: "bg-white/5 text-ink-faint ring-white/10" },
};

/** Small colored qualification-status badge. */
export function QualBadge({ status }: QualBadgeProps) {
  const { label, className } = STATUS_CONFIG[status];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-chip px-sm py-[3px] ring-1",
        "font-condensed text-caption font-semibold uppercase tracking-[0.06em] leading-none",
        className,
      )}
    >
      {label}
    </span>
  );
}
