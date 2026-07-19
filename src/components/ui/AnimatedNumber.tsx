"use client";

import { useEffect, useRef } from "react";
import { useMotionValue, useSpring, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  duration?: number;
  className?: string;
}

/**
 * Spring count-up. Writes to the span's textContent via a ref every frame —
 * NEVER re-renders per frame. Rounded to `decimals`, tabular + font-stat.
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  duration = 0.5,
  className,
}: AnimatedNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  // Base motion value we animate toward; a spring smooths it for the count-up.
  const mv = useMotionValue(value);
  const spring = useSpring(mv, {
    // Map the requested duration to a spring feel: shorter -> snappier.
    stiffness: Math.max(40, Math.round(120 / Math.max(duration, 0.15))),
    damping: 18,
    mass: 0.8,
  });

  const format = (n: number) => n.toFixed(decimals);

  useEffect(() => {
    // Seed the DOM immediately so SSR/first paint shows a sensible value.
    if (ref.current) ref.current.textContent = format(spring.get());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (reduced) {
      // No animation: jump straight to target.
      mv.set(value);
      spring.jump(value);
      if (ref.current) ref.current.textContent = format(value);
      return;
    }
    mv.set(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduced]);

  useEffect(() => {
    const unsubscribe = spring.on("change", (latest) => {
      if (ref.current) ref.current.textContent = format(latest);
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decimals]);

  return (
    <span ref={ref} className={cn("tabular font-stat", className)}>
      {format(value)}
    </span>
  );
}
