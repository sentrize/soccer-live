"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Kicker } from "./Kicker";

export interface WorldClockProps {
  timezone?: string; // IANA timezone, e.g. "Europe/London"
  label?: string;
  className?: string;
}

function formatNow(formatter: Intl.DateTimeFormat): string {
  return formatter.format(new Date());
}

/** Live HH:MM:SS clock in an IANA timezone. Ticks every 1s; cleans up. */
export function WorldClock({ timezone, label, className }: WorldClockProps) {
  const formatterRef = useRef<Intl.DateTimeFormat>(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: timezone,
    }),
  );

  const [time, setTime] = useState<string>("--:--:--");

  useEffect(() => {
    formatterRef.current = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: timezone,
    });
    setTime(formatNow(formatterRef.current));
    const id = setInterval(() => {
      setTime(formatNow(formatterRef.current));
    }, 1000);
    return () => clearInterval(id);
  }, [timezone]);

  return (
    <div className={cn("flex flex-col items-start gap-xs", className)}>
      {label ? <Kicker color="blue">{label}</Kicker> : null}
      <span className="tabular font-stat text-clock font-bold leading-none text-ink">{time}</span>
    </div>
  );
}
