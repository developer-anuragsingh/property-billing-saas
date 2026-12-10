"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import {
  AlertTriangle,
  CalendarClock,
  ChevronDown,
  DoorOpen,
} from "lucide-react";
import { SILK_EASE } from "@/components/motion/motion-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HoverTip } from "@/components/ui/tooltip";
import { WhatsAppActionButton } from "@/components/ui/whatsapp-action-button";
import {
  buildLeaseRenewalWhatsAppMessage,
  buildSpaceAlerts,
  formatShortIsoDate,
  type LeaseSpaceAlert,
} from "@/lib/lease-alerts";
import type { Space } from "@/types/billing";

interface LeaseAlertsBannerProps {
  propertyName: string;
  spaces: Space[];
  onOpenSpacesDirectory: () => void;
}

function alertBadgeText(alert: LeaseSpaceAlert): string {
  if (alert.kind === "vacant") return "Vacant unit";
  if (alert.daysLeft === null) return "Check lease";
  if (alert.daysLeft < 0) {
    const d = Math.abs(alert.daysLeft);
    return `Expired ${d}d ago • ${formatShortIsoDate(alert.space.endDate)}`;
  }
  if (alert.daysLeft === 0) {
    return `Ends today • ${formatShortIsoDate(alert.space.endDate)}`;
  }
  return `Expires in ${alert.daysLeft}d • ${formatShortIsoDate(alert.space.endDate)}`;
}

export function LeaseAlertsBanner({
  propertyName,
  spaces,
  onOpenSpacesDirectory,
}: LeaseAlertsBannerProps) {
  const [expanded, setExpanded] = useState(false);

  const summary = useMemo(() => buildSpaceAlerts(spaces), [spaces]);

  if (summary.totalAttentionCount === 0) {
    return null;
  }

  return (
    <div className="cb-pane rounded-[22px] overflow-hidden">
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
            <CalendarClock className="h-4 w-4 text-primary shrink-0" />
            <span>Lease &amp; Unit Alerts</span>
          </span>

          {summary.expired.length > 0 && (
            <Badge
              variant="outline"
              className="border-tone-danger-accent/35 bg-tone-danger-accent/12 text-tone-danger text-[11px] gap-1"
            >
              <AlertTriangle className="h-3 w-3" />
              {summary.expired.length} Expired
            </Badge>
          )}

          {summary.expiringSoon.length > 0 && (
            <Badge
              variant="outline"
              className="border-tone-outstanding-accent/35 bg-tone-outstanding-accent/12 text-tone-outstanding text-[11px] gap-1"
            >
              <CalendarClock className="h-3 w-3" />
              {summary.expiringSoon.length} Expiring ≤60d
            </Badge>
          )}

          {summary.vacant.length > 0 && (
            <Badge variant="secondary" className="text-[11px] gap-1">
              <DoorOpen className="h-3 w-3" />
              {summary.vacant.length} Vacant
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          <HoverTip text="Open Spaces Directory to renew leases or update vacant status">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={onOpenSpacesDirectory}
            >
              <DoorOpen className="mr-1.5 h-3.5 w-3.5" />
              Manage Units
            </Button>
          </HoverTip>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs text-muted-foreground"
            onClick={() => setExpanded((prev) => !prev)}
          >
            <span>{expanded ? "Hide" : "Review"}</span>
            <ChevronDown
              className={`ml-1 h-3.5 w-3.5 transition-transform duration-300 ${
                expanded ? "rotate-180" : ""
              }`}
            />
          </Button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <m.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: SILK_EASE }}
            className="overflow-hidden border-t border-[var(--cb-line)] bg-[var(--cb-surface-2)]"
          >
            <div className="p-3.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {summary.all.map((alert) => {
                const waMessage =
                  alert.kind !== "vacant"
                    ? buildLeaseRenewalWhatsAppMessage(
                        alert.space,
                        propertyName,
                        alert.daysLeft
                      )
                    : null;

                return (
                  <div
                    key={alert.id}
                    className="rounded-[16px] border border-[var(--cb-line)] bg-[var(--cb-glass-2)] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)] text-[10px] font-bold font-mono shrink-0">
                          #{alert.space.shop}
                        </span>
                        <span className="font-semibold truncate">
                          {alert.space.businessName}
                        </span>
                      </div>
                      <div
                        className={`text-[11px] mt-1 font-medium ${
                          alert.kind === "expired"
                            ? "text-tone-danger"
                            : alert.kind === "expiring_soon"
                              ? "text-tone-outstanding"
                              : "text-muted-foreground"
                        }`}
                      >
                        {alertBadgeText(alert)}
                      </div>
                    </div>

                    {waMessage && (
                      <WhatsAppActionButton
                        phone={alert.space.phone}
                        contacts={alert.space.whatsappContacts}
                        contactFallbackName={alert.space.name}
                        message={waMessage}
                        recipientLabel={`#${alert.space.shop} • ${alert.space.businessName}`}
                        variant="compact"
                        tooltip="Send lease renewal reminder on WhatsApp"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
