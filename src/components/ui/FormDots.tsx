"use client";

import { cn } from "@/lib/utils";

export interface FormDotsProps {
  form: ("W" | "D" | "L")[];
  className?: string;
}

const RESULT_STYLE: Record<"W" | "D" | "L", string> = {
  W: "bg-live text-void",
  D: "bg-ink-faint text-void",
  L: "bg-danger text-void",
};

/** Recent-form dots (W/D/L), most recent last. */
export function FormDots({ form, className }: FormDotsProps) {
  return (
    <div className={cn("inline-flex items-center gap-[6px]", className)}>
      {form.map((r, i) => (
        <span
          key={`${r}-${i}`}
          className={cn(
            "inline-flex h-[22px] w-[22px] items-center justify-center rounded-full",
            "font-stat text-caption font-bold leading-none",
            RESULT_STYLE[r],
          )}
          aria-label={r === "W" ? "Win" : r === "D" ? "Draw" : "Loss"}
        >
          {r}
        </span>
      ))}
    </div>
  );
}
