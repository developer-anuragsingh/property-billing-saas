"use client";

import { cn } from "@/lib/utils";

interface PillSwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel: string;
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
  title,
  variant = "compact",
  stopPropagation = false,
  className,
}: PillSwitchProps) {
  return (
    <button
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
        "inline-flex items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
        disabled ? "cursor-not-allowed" : "cursor-pointer",
        variant === "framed"
          ? "h-8 border border-border/80 bg-card/80 px-1.5 shadow-xs hover:border-primary/40"
          : "",
        className
      )}
    >
      <span
        className={cn(
          "relative inline-flex h-5 w-9 items-center rounded-full transition-colors",
          checked ? "bg-primary" : "bg-muted-foreground/30"
        )}
      >
        <span
          className={cn(
            "inline-block h-4 w-4 rounded-full bg-card shadow transition-transform duration-200",
            checked ? "translate-x-[18px]" : "translate-x-0.5"
          )}
        />
      </span>
    </button>
  );
}
