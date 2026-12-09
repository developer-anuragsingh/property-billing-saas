"use client";

import { Check, CircleDashed, Loader2 } from "lucide-react";
import { usePrivacy } from "@/components/privacy/privacy-provider";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getPaymentStatus } from "@/lib/billing-math";
import { formatPaymentAuditTooltip } from "@/lib/export-utils";
import type { Invoice, PaymentStatus } from "@/types/billing";

interface CollectionSummaryMatrixProps {
  invoices: Invoice[];
  togglingKey?: string | null;
  onTogglePayment?: (
    invoiceId: string,
    field: "rentPaid" | "electricityPaid" | "maintenancePaid",
    value: boolean
  ) => Promise<void>;
}

export function statusBadgeClasses(status: PaymentStatus): string {
  switch (status) {
    case "Fully Cleared":
      return "bg-tone-collected-accent/12 text-tone-collected border border-tone-collected-accent/25 hover:bg-tone-collected-accent/12";
    case "Partial":
      return "bg-tone-outstanding-accent/12 text-tone-outstanding border border-tone-outstanding-accent/25 hover:bg-tone-outstanding-accent/12";
    case "Unpaid":
      return "bg-tone-danger-accent/12 text-tone-danger border border-tone-danger-accent/25 hover:bg-tone-danger-accent/12";
  }
}

export function StatusDotBadge({ status }: { status: PaymentStatus }) {
  const dotColor =
    status === "Fully Cleared"
      ? "bg-tone-collected-accent"
      : status === "Partial"
        ? "bg-tone-outstanding-accent"
        : "bg-tone-danger-accent";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClasses(status)}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
      {status}
    </span>
  );
}

function MatrixCheckChip({
  paid,
  busy,
  label,
  auditTitle,
  onClick,
}: {
  paid: boolean;
  busy: boolean;
  label: string;
  auditTitle?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={!onClick || busy}
      onClick={onClick}
      title={
        auditTitle ??
        `${label}: ${paid ? "Paid (click to mark pending)" : "Pending (click to mark paid)"}`
      }
      className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition-all ${
        onClick ? "cursor-pointer hover:scale-105" : "cursor-default"
      } ${
        paid
          ? "bg-tone-collected-accent/15 text-tone-collected border-tone-collected-accent/30"
          : "bg-muted/60 text-muted-foreground/60 border-border hover:border-foreground/25"
      }`}
    >
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : paid ? (
        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
      ) : (
        <CircleDashed className="h-3.5 w-3.5" />
      )}
    </button>
  );
}

export function CollectionSummaryMatrix({
  invoices,
  togglingKey,
  onTogglePayment,
}: CollectionSummaryMatrixProps) {
  const { maskINR } = usePrivacy();
  return (
    <div className="rounded-xl border border-border/80 bg-card shadow-[var(--card-shadow)] overflow-hidden">
      <div className="px-4 py-2.5 border-b bg-muted/35 flex items-center justify-between gap-2">
        <div className="text-xs sm:text-sm font-semibold">
          Collection Audit Matrix
          {onTogglePayment && (
            <span className="ml-2 text-xs font-normal text-muted-foreground hidden sm:inline">
              (Click any status icon to toggle)
            </span>
          )}
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">
          {invoices.length} billed space{invoices.length === 1 ? "" : "s"}
        </span>
      </div>

      {/* Zero-scroll stacked mobile matrix */}
      <div className="sm:hidden divide-y divide-border">
        {invoices.map((inv) => {
          const status = getPaymentStatus(inv);
          return (
            <div key={inv.id} className="p-3 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold truncate">
                    #{inv.shop} • {inv.businessName}
                  </div>
                  <div className="text-[11px] text-muted-foreground truncate tabular-nums">
                    {inv.tenantName} • Rent {maskINR(inv.rentAmount)} • Util{" "}
                    {maskINR(inv.totalDue)}
                  </div>
                </div>
                <StatusDotBadge status={status} />
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-medium">
                {(
                  [
                    ["rentPaid", "Rent", inv.rentPaid],
                    ["electricityPaid", "Elec", inv.electricityPaid],
                    ["maintenancePaid", "Maint", inv.maintenancePaid],
                  ] as const
                ).map(([field, label, paid]) => (
                  <button
                    key={field}
                    type="button"
                    disabled={!onTogglePayment || togglingKey === `${inv.id}-${field}`}
                    onClick={() => onTogglePayment?.(inv.id, field, !paid)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 cursor-pointer transition-colors ${
                      paid
                        ? "bg-tone-collected-accent/12 text-tone-collected border-tone-collected-accent/30"
                        : "bg-muted/35 text-muted-foreground border-border"
                    }`}
                  >
                    {paid ? (
                      <Check className="h-3 w-3 stroke-[2.5]" />
                    ) : (
                      <CircleDashed className="h-3 w-3" />
                    )}
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop full matrix table */}
      <div className="hidden sm:block overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Space</TableHead>
              <TableHead>Tenant / Business</TableHead>
              <TableHead className="text-right">Rent</TableHead>
              <TableHead className="text-right">Utility</TableHead>
              <TableHead className="text-center">Rent</TableHead>
              <TableHead className="text-center">Electric</TableHead>
              <TableHead className="text-center">Maint.</TableHead>
              <TableHead className="text-right">Overall Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.map((inv) => {
              const status = getPaymentStatus(inv);
              return (
                <TableRow key={inv.id}>
                  <TableCell className="font-mono font-semibold">
                    #{inv.shop}
                    <span className="ml-1.5 font-sans font-normal text-xs text-muted-foreground">
                      ({inv.type})
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{inv.businessName}</div>
                    <div className="text-xs text-muted-foreground">
                      {inv.tenantName}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums">
                    {maskINR(inv.rentAmount)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold tabular-nums">
                    {maskINR(inv.totalDue)}
                  </TableCell>
                  <TableCell className="text-center">
                    <MatrixCheckChip
                      paid={inv.rentPaid}
                      busy={togglingKey === `${inv.id}-rentPaid`}
                      label="Rent"
                      auditTitle={formatPaymentAuditTooltip(
                        "Rent",
                        inv.rentPaid,
                        inv.rentPaidAt,
                        inv.rentPaymentMode
                      )}
                      onClick={
                        onTogglePayment
                          ? () => onTogglePayment(inv.id, "rentPaid", !inv.rentPaid)
                          : undefined
                      }
                    />
                  </TableCell>
                  <TableCell className="text-center">
                    <MatrixCheckChip
                      paid={inv.electricityPaid}
                      busy={togglingKey === `${inv.id}-electricityPaid`}
                      label="Electricity"
                      auditTitle={formatPaymentAuditTooltip(
                        "Electricity",
                        inv.electricityPaid,
                        inv.electricityPaidAt,
                        inv.electricityPaymentMode
                      )}
                      onClick={
                        onTogglePayment
                          ? () =>
                              onTogglePayment(
                                inv.id,
                                "electricityPaid",
                                !inv.electricityPaid
                              )
                          : undefined
                      }
                    />
                  </TableCell>
                  <TableCell className="text-center">
                    <MatrixCheckChip
                      paid={inv.maintenancePaid}
                      busy={togglingKey === `${inv.id}-maintenancePaid`}
                      label="Maintenance"
                      auditTitle={formatPaymentAuditTooltip(
                        "Maintenance",
                        inv.maintenancePaid,
                        inv.maintenancePaidAt,
                        inv.maintenancePaymentMode
                      )}
                      onClick={
                        onTogglePayment
                          ? () =>
                              onTogglePayment(
                                inv.id,
                                "maintenancePaid",
                                !inv.maintenancePaid
                              )
                          : undefined
                      }
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <StatusDotBadge status={status} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
