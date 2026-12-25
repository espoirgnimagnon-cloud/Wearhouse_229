"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";

export type RevealDirection = "up" | "down" | "left" | "right" | "none";

export interface MotionRevealProps
  extends Omit<HTMLMotionProps<"div">, "initial" | "whileInView" | "viewport"> {
  children: ReactNode;
  direction?: RevealDirection;
  delay?: number;
  duration?: number;
  distance?: number;
  once?: boolean;
  /** Déclenche l'animation immédiatement au montage au lieu d'attendre le scroll. */
  immediate?: boolean;
}

const WEARHOUSE_EASE = [0.22, 1, 0.36, 1] as const;

function getOffset(direction: RevealDirection, distance: number) {
  switch (direction) {
    case "up":
      return { x: 0, y: distance };
    case "down":
      return { x: 0, y: -distance };
    case "left":
      return { x: distance, y: 0 };
    case "right":
      return { x: -distance, y: 0 };
    case "none":
      return { x: 0, y: 0 };
  }
}

export function MotionReveal({
  children,
  direction = "up",
  delay = 0,
  duration = 0.62,
  distance = 14,
  once = true,
  immediate = false,
  className,
  ...props
}: MotionRevealProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return (
      <motion.div
        initial={false}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0 }}
        className={cn(className)}
        {...props}
      >
        {children}
      </motion.div>
    );
  }

  const offset = getOffset(direction, distance);
  const initialState = {
    opacity: 0,
    x: offset.x,
    y: offset.y,
  };
  const visibleState = {
    opacity: 1,
    x: 0,
    y: 0,
  };

  return (
    <motion.div
      initial={initialState}
      {...(immediate
        ? { animate: visibleState }
        : {
            whileInView: visibleState,
            viewport: { once, amount: "some" },
          })}
      transition={{
        duration,
        delay,
        ease: WEARHOUSE_EASE,
      }}
      className={cn(className)}
      {...props}
    >
      {children}
    </motion.div>
  );
}
