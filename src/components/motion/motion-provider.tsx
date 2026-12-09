"use client";

import type { ReactNode } from "react";
import { LazyMotion, MotionConfig, domAnimation } from "motion/react";

export const SILK_EASE = [0.22, 1, 0.36, 1] as const;

export const SPRING_PILL = {
  type: "spring",
  stiffness: 420,
  damping: 34,
  mass: 0.85,
} as const;

export const SPRING_SOFT = {
  type: "spring",
  stiffness: 300,
  damping: 28,
} as const;

/**
 * Provides lightweight async Motion features (~5 KB initial) across the workspace
 * while automatically honoring the user's OS reduced-motion preference.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig
        reducedMotion="user"
        transition={{ duration: 0.32, ease: SILK_EASE }}
      >
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
