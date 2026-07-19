"use client";

import { Timer } from "lucide-react";
import { CountdownClock, Kicker } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface CountdownPanelProps {
  /** ISO datetime to count down to. */
  target: string;
  /** Label above the clock, e.g. "NEXT MATCH". */
  label: string;
  className?: string;
}

/**
 * CountdownPanel — glass panel wrapping the CountdownClock atom with a gold
 * accent header. Presentational; the clock atom owns its own ticking + cleanup.
 */
export function CountdownPanel({ target, label, className }: CountdownPanelProps) {
  return (
    <div
      className={cn(
        "glass-neon relative overflow-hidden rounded-panel px-2xl py-xl shadow-glow-gold",
        className,
      )}
    >
      {/* gold accent bar */}
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 w-[6px] bg-[image:var(--grad-gold)] shadow-gold-bar"
      />
      {/* soft gold wash */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gold/20 blur-3xl"
      />

      <div className="relative flex flex-col items-center gap-lg">
        <div className="flex items-center gap-sm">
          <Timer className="h-5 w-5 text-gold" strokeWidth={2.25} aria-hidden />
          <Kicker color="gold" className="text-label">
            {label}
          </Kicker>
        </div>

        <CountdownClock target={target} />
      </div>
    </div>
  );
}
