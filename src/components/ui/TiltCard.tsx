"use client";

import type { PointerEvent, ReactNode } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { cn } from "@/lib/utils";

export interface TiltCardProps {
  children: ReactNode;
  className?: string;
  intensity?: number;
}

const SPRING = { type: "spring" as const, stiffness: 300, damping: 30 };

/**
 * 3D pointer-tilt card (framer-motion). Reads pointer position through
 * MotionValues — no per-frame re-renders. If there is no pointer (livestream
 * kiosk), it simply never receives pointer events and stays flat.
 */
export function TiltCard({ children, className, intensity = 12 }: TiltCardProps) {
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);

  const rotateY = useSpring(useTransform(px, [0, 1], [-intensity, intensity]), SPRING);
  const rotateX = useSpring(
    useTransform(py, [0, 1], [intensity * 0.85, -intensity * 0.85]),
    SPRING,
  );

  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    px.set((e.clientX - rect.left) / rect.width);
    py.set((e.clientY - rect.top) / rect.height);
  };

  const handleLeave = () => {
    px.set(0.5);
    py.set(0.5);
  };

  return (
    <motion.div
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{
        rotateX,
        rotateY,
        transformPerspective: 900,
        transformStyle: "preserve-3d",
        willChange: "transform",
      }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
}
