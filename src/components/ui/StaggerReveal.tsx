"use client";

import type { ReactNode } from "react";
import { motion, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";

export interface StaggerRevealProps {
  children: ReactNode;
  stagger?: number;
  className?: string;
}

export interface StaggerItemProps {
  children: ReactNode;
  className?: string;
}

const BROADCAST_EASE = [0.16, 1, 0.3, 1] as const;

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 24, filter: "blur(6px)" },
  show: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.5, ease: BROADCAST_EASE },
  },
};

/**
 * Parent container that reveals its <StaggerItem> children with a configurable
 * per-child stagger. Children inherit the "show" state via variant propagation.
 */
export function StaggerReveal({ children, stagger = 0.06, className }: StaggerRevealProps) {
  const containerVariants: Variants = {
    hidden: {},
    show: {
      transition: { staggerChildren: stagger, delayChildren: 0.1 },
    },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
}

/** A single revealed child inside a <StaggerReveal>. */
export function StaggerItem({ children, className }: StaggerItemProps) {
  return (
    <motion.div variants={itemVariants} className={cn("will-change-transform", className)}>
      {children}
    </motion.div>
  );
}
