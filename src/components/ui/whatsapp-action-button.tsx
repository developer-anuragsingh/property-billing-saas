"use client";

import { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  MessageCircle,
  Send,
  UserRound,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { HoverTip } from "@/components/ui/tooltip";
import { useToast } from "@/components/ui/toast-provider";
import { buildWhatsAppContactLinks } from "@/lib/export-utils";
import { cn } from "@/lib/utils";
import type { WhatsAppContact } from "@/types/billing";

interface WhatsAppActionButtonProps {
  phone?: string | null;
  contacts?: WhatsAppContact[] | null;
  contactFallbackName?: string;
  message: string;
  recipientLabel?: string;
  variant?: "pill" | "compact" | "icon";
  tooltip?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Renders a 1-click WhatsApp link when 1 contact is saved on the tenant,
 * or a clean named recipient dropdown picker (plus "Open all") when 2+ contacts are saved.
 */
export function WhatsAppActionButton({
  phone,
  contacts,
  contactFallbackName,
  message,
  recipientLabel,
  variant = "pill",
  tooltip,
  ariaLabel,
  className,
}: WhatsAppActionButtonProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const recipients = useMemo(
    () =>
      buildWhatsAppContactLinks(
        {
          name: contactFallbackName,
          phone,
          whatsappContacts: contacts,
        },
        message
      ),
    [contactFallbackName, phone, contacts, message]
  );

  if (recipients.length === 0) {
    return null;
  }

  async function handleCopyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      toast("WhatsApp message copied to clipboard.", "success");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("Unable to access clipboard.", "error");
    }
  }

  function handleOpenAll() {
    let blockedCount = 0;
    for (const r of recipients) {
      const win = window.open(r.href, "_blank", "noopener,noreferrer");
      if (!win) blockedCount += 1;
    }
    if (blockedCount > 0) {
      toast(
        "Browser blocked extra WhatsApp tabs — allow pop-ups or pick contacts one by one.",
        "info"
      );
    }
  }

  const triggerStyles =
    variant === "icon"
      ? "inline-flex h-8 items-center justify-center gap-0.5 rounded-full px-2 text-[var(--cb-up)] hover:bg-[var(--cb-up-soft)] transition-colors cursor-pointer"
      : variant === "compact"
        ? "inline-flex h-7 items-center gap-1 rounded-full border border-[color-mix(in_srgb,var(--cb-up)_30%,transparent)] bg-[var(--cb-up-soft)] px-2.5 text-[11px] font-semibold text-[var(--cb-up)] hover:brightness-95 transition-all shrink-0 cursor-pointer"
        : "inline-flex h-7.5 items-center justify-center gap-1 rounded-full border border-[color-mix(in_srgb,var(--cb-up)_30%,transparent)] bg-[var(--cb-up-soft)] px-3 text-xs font-semibold text-[var(--cb-up)] hover:brightness-95 transition-all shrink-0 cursor-pointer";

  const iconSize = variant === "compact" ? "h-3 w-3" : "h-3.5 w-3.5";

  if (recipients.length === 1) {
    const single = recipients[0];
    const singleTip = tooltip
      ? `${tooltip} — ${single.name} (${single.display})`
      : `Send to ${single.name} (${single.display}) on WhatsApp`;
    const singleNode = (
      <a
        href={single.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ariaLabel ?? `Send WhatsApp message to ${single.name}`}
        className={cn(triggerStyles, variant === "icon" && "w-8 px-0", className)}
      >
        <MessageCircle className={iconSize} />
        {variant !== "icon" && <span>WhatsApp</span>}
      </a>
    );

    return <HoverTip text={singleTip}>{singleNode}</HoverTip>;
  }

  const triggerContent = (
    <DropdownMenuTrigger
      aria-label={
        ariaLabel ??
        `Choose WhatsApp contact (${recipients.length} saved)`
      }
      className={cn(triggerStyles, className)}
    >
      <MessageCircle className={iconSize} />
      {variant === "icon" ? (
        <span className="text-[10px] font-bold tabular-nums leading-none">
          {recipients.length}
        </span>
      ) : (
        <span>WhatsApp ({recipients.length})</span>
      )}
      <ChevronDown className="h-3 w-3 opacity-80" />
    </DropdownMenuTrigger>
  );

  return (
    <DropdownMenu>
      {tooltip ? (
        <HoverTip text={`${tooltip} (${recipients.length} contacts saved)`}>
          {triggerContent}
        </HoverTip>
      ) : (
        triggerContent
      )}
      <DropdownMenuContent align="end" className="w-auto min-w-68 p-1.5">
        <DropdownMenuLabel className="flex items-center justify-between gap-2 px-2 py-1 text-[11px]">
          <span className="truncate">
            {recipientLabel
              ? `Send to ${recipientLabel}`
              : "Select Contact Person"}
          </span>
          <span className="text-[10px] font-mono text-muted-foreground">
            {recipients.length} contacts
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {recipients.map((entry, idx) => (
          <DropdownMenuItem
            key={entry.digits}
            render={
              <a
                href={entry.href}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
            className="flex items-center justify-between gap-3 px-2 py-1.5 cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <UserRound className="h-3.5 w-3.5 text-tone-collected shrink-0" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-foreground truncate max-w-36">
                    {entry.name}
                  </span>
                  {idx === 0 && (
                    <span className="rounded bg-tone-collected-accent/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-tone-collected shrink-0">
                      Primary
                    </span>
                  )}
                </div>
                <div className="font-mono text-[11px] text-muted-foreground">
                  {entry.display}
                </div>
              </div>
            </div>
            <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={handleOpenAll}
          className="flex items-center justify-between gap-2 px-2 py-1.5 text-xs font-medium text-tone-collected cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Send className="h-3.5 w-3.5" />
            Open all ({recipients.length} chats)
          </span>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => void handleCopyMessage()}
          className="flex items-center justify-between gap-2 px-2 py-1.5 text-xs text-muted-foreground cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            {copied ? (
              <Check className="h-3.5 w-3.5 text-tone-collected" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            Copy message text
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
