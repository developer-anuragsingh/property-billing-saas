"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

interface PillSwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel: string;
  label?: string;
  title?: string;
  variant?: "framed" | "compact";
  stopPropagation?: boolean;
  className?: string;
}

export function PillSwitch({
  checked,
  onCheckedChange,
  disabled = false,
  ariaLabel,
  label,
  title,
  variant = "compact",
  stopPropagation = false,
  className,
}: PillSwitchProps) {
  const switchId = useId();

  const control = (
    <button
      id={switchId}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      title={title}
      disabled={disabled}
      onClick={(e) => {
        if (stopPropagation) e.stopPropagation();
        if (!disabled) onCheckedChange(!checked);
      }}
      className={cn(
        "relative inline-flex shrink-0 items-center rounded-full transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] after:absolute after:-inset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
        disabled ? "cursor-not-allowed" : "cursor-pointer",
        variant === "framed"
          ? "h-8 border border-border/80 bg-card/85 px-1.5 shadow-xs hover:border-primary/40"
          : "",
        className
      )}
    >
      <span
        className={cn(
          "relative inline-flex h-5 w-9 items-center rounded-full border transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          checked
            ? "border-primary bg-primary"
            : "border-border/80 bg-input dark:bg-muted/70"
        )}
      >
        <span
          className={cn(
            "inline-block h-3.5 w-3.5 rounded-full shadow-sm ring-1 ring-black/15 dark:ring-white/20 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            checked
              ? "translate-x-[17px] bg-primary-foreground"
              : "translate-x-0.5 bg-card"
          )}
        />
      </span>
    </button>
  );

  if (!label) {
    return control;
  }

  return (
    <label
      htmlFor={switchId}
      className={cn(
        "inline-flex items-center gap-2 text-xs select-none",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
      )}
    >
      <span
        className={cn(
          "font-medium transition-colors duration-200",
          checked ? "text-foreground" : "text-muted-foreground"
        )}
      >
        {label}
      </span>
      {control}
    </label>
  );
}
