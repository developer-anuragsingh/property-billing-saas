"use client";

import type { ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  Loader2,
  ShieldQuestionMarkIcon,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ConfirmDialogTone = "primary" | "warn" | "up" | "down";

const TONE_BADGE: Record<ConfirmDialogTone, string> = {
  primary: "bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]",
  warn: "bg-[var(--cb-warn-soft)] text-[var(--cb-warn)]",
  up: "bg-[var(--cb-up-soft)] text-[var(--cb-up)]",
  down: "bg-[var(--cb-down-soft)] text-[var(--cb-down)]",
};

const TONE_CONFIRM_BTN: Record<ConfirmDialogTone, string> = {
  primary:
    "text-[var(--cb-primary-ink)] hover:bg-[var(--cb-primary-soft)] hover:text-[var(--cb-primary-ink)]",
  warn: "text-[var(--cb-warn)] hover:bg-[var(--cb-warn-soft)] hover:text-[var(--cb-warn)]",
  up: "text-[var(--cb-up)] hover:bg-[var(--cb-up-soft)] hover:text-[var(--cb-up)]",
  down: "text-[var(--cb-down)] hover:bg-[var(--cb-down-soft)] hover:text-[var(--cb-down)]",
};

function defaultIconForTone(tone: ConfirmDialogTone) {
  switch (tone) {
    case "up":
      return <Check className="size-6" aria-hidden="true" />;
    case "warn":
    case "down":
      return <AlertTriangle className="size-6" aria-hidden="true" />;
    default:
      return <ShieldQuestionMarkIcon className="size-6" aria-hidden="true" />;
  }
}

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tone?: ConfirmDialogTone;
  icon?: ReactNode;
  title: ReactNode;
  description: ReactNode;
  cancelLabel?: string;
  confirmLabel: string;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}

/**
 * Corbel-aligned split-footer confirmation dialog built on Base UI AlertDialog.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  tone = "primary",
  icon,
  title,
  description,
  cancelLabel = "Cancel",
  confirmLabel,
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && loading) return;
        onOpenChange(next);
      }}
    >
      <AlertDialogContent className="gap-0 overflow-hidden p-0 sm:max-w-sm">
        <div className="flex flex-col items-center justify-center gap-2.5 px-6 py-7 text-center">
          <div
            className={cn(
              "flex size-12 items-center justify-center rounded-full",
              TONE_BADGE[tone]
            )}
          >
            {icon ?? defaultIconForTone(tone)}
          </div>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </div>

        <AlertDialogFooter>
          <AlertDialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                disabled={loading}
                className="h-12 flex-1 rounded-none border-0 px-3 text-[13px] font-semibold text-[var(--cb-muted)] hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]"
              />
            }
          >
            {cancelLabel}
          </AlertDialogClose>
          <Button
            type="button"
            variant="ghost"
            disabled={loading}
            onClick={() => void onConfirm()}
            className={cn(
              "h-12 flex-1 rounded-none border-0 px-3 text-[13px] font-semibold",
              TONE_CONFIRM_BTN[tone]
            )}
          >
            {loading && (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
