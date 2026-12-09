"use client";

import { useEffect, useState } from "react";
import { useMotionValueEvent, useSpring } from "motion/react";
import { usePrivacy } from "@/components/privacy/privacy-provider";

interface AnimatedINRProps {
  value: number;
  decimals?: number;
  className?: string;
}

/**
 * Smoothly interpolates INR currency changes with spring physics while respecting
 * Privacy Mode masking so hidden amounts never briefly flash unmasked values.
 */
export function AnimatedINR({
  value,
  decimals = 0,
  className,
}: AnimatedINRProps) {
  const { hideAmounts, maskINR } = usePrivacy();
  const [displayValue, setDisplayValue] = useState(value);

  const spring = useSpring(value, {
    stiffness: 180,
    damping: 26,
    mass: 0.7,
  });

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  useMotionValueEvent(spring, "change", (latest) => {
    setDisplayValue(latest);
  });

  const shown = hideAmounts ? value : displayValue;
  return <span className={className}>{maskINR(shown, decimals)}</span>;
}
