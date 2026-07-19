"use client";

import { useEffect, useState } from "react";
import { cn, pad2 } from "@/lib/utils";
import { Kicker } from "./Kicker";

export interface CountdownClockProps {
  target: string; // ISO datetime
  label?: string;
  className?: string;
}

interface Remaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  done: boolean;
}

function computeRemaining(targetMs: number): Remaining {
  const diff = Math.max(0, targetMs - Date.now());
  const totalSec = Math.floor(diff / 1000);
  return {
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
    done: diff <= 0,
  };
}

/** Live countdown to an ISO target. Ticks every 1s; cleans up its interval. */
export function CountdownClock({ target, label, className }: CountdownClockProps) {
  const [remaining, setRemaining] = useState<Remaining>(() =>
    computeRemaining(new Date(target).getTime()),
  );

  useEffect(() => {
    const targetMs = new Date(target).getTime();
    // Re-sync once when target changes (deferred so it isn't a synchronous
    // setState inside the effect body), then tick every second.
    let raf = 0;
    if (typeof requestAnimationFrame !== "undefined") {
      raf = requestAnimationFrame(() => setRemaining(computeRemaining(targetMs)));
    }
    const id = setInterval(() => {
      setRemaining(computeRemaining(targetMs));
    }, 1000);
    return () => {
      clearInterval(id);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [target]);

  const cell = (val: string, unit: string) => (
    <div className="flex flex-col items-center">
      <span className="tabular font-stat text-clock font-bold leading-none text-ink">{val}</span>
      <span className="mt-[2px] font-condensed text-caption uppercase tracking-[0.08em] text-ink-faint">
        {unit}
      </span>
    </div>
  );

  return (
    <div className={cn("flex flex-col items-center gap-sm", className)}>
      {label ? <Kicker color="gold">{label}</Kicker> : null}
      <div className="flex items-start gap-md">
        {cell(pad2(remaining.days), "days")}
        <span className="tabular font-stat text-clock font-bold leading-none text-ink-faint">:</span>
        {cell(pad2(remaining.hours), "hrs")}
        <span className="tabular font-stat text-clock font-bold leading-none text-ink-faint">:</span>
        {cell(pad2(remaining.minutes), "min")}
        <span className="tabular font-stat text-clock font-bold leading-none text-ink-faint">:</span>
        {cell(pad2(remaining.seconds), "sec")}
      </div>
    </div>
  );
}
