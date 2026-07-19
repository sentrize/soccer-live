"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Kicker } from "./Kicker";

export interface SectionTitleProps {
  title: string;
  kicker?: string;
  icon?: LucideIcon;
  accent?: "gold" | "blue";
  className?: string;
}

/** Section header: optional kicker + accent-barred title with optional lucide icon. */
export function SectionTitle({
  title,
  kicker,
  icon: Icon,
  accent = "gold",
  className,
}: SectionTitleProps) {
  const accentText = accent === "gold" ? "text-gold" : "text-blue-electric";
  const barClass = accent === "gold" ? "bg-gold shadow-gold-bar" : "bg-blue-electric shadow-glow-blue-sm";

  return (
    <div className={cn("flex flex-col gap-sm", className)}>
      {kicker ? <Kicker color={accent}>{kicker}</Kicker> : null}
      <div className="flex items-center gap-md">
        <span className={cn("h-[36px] w-[4px] rounded-chip", barClass)} aria-hidden />
        {Icon ? <Icon className={cn("h-[32px] w-[32px]", accentText)} aria-hidden /> : null}
        <h2 className="font-display text-display-2 font-semibold uppercase leading-none text-ink text-scrim">
          {title}
        </h2>
      </div>
    </div>
  );
}
