"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { m } from "motion/react";
import {
  Check,
  Copy,
  FileDown,
  FileSpreadsheet,
  Files,
  Grid3X3,
  LayoutGrid,
  Loader2,
  Lock,
  MessageCircle,
  Search,
  Table2,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SPRING_PILL } from "@/components/motion/motion-provider";
import { usePrivacy } from "@/components/privacy/privacy-provider";
import { useToast } from "@/components/ui/toast-provider";
import { HoverTip, InfoHint } from "@/components/ui/tooltip";
import {
  CollectionSummaryMatrix,
  StatusDotBadge,
} from "@/components/ledger/collection-summary-matrix";
import {
  downloadBulkMonthPdf,
  downloadSingleInvoicePdf,
} from "@/components/pdf/pdf-export";
import {
  calculateDashboardMetrics,
  formatMonthLabel,
  getInvoiceElectricityAmount,
  getPaymentStatus,
} from "@/lib/billing-math";
import { useCursorTorch } from "@/lib/use-scroll-spotlight";
import {
  buildTenantUtilityReminder,
  buildWhatsAppDeepLink,
  downloadMonthCsv,
  formatPaymentAuditLabel,
  formatPaymentAuditTooltip,
} from "@/lib/export-utils";
import {
  PAYMENT_MODES,
  type Invoice,
  type PaymentMode,
  type Space,
} from "@/types/billing";

interface MonthlyAccordionLedgerProps {
  propertyName: string;
  upiId?: string;
  upiPayeeName?: string;
  spaces?: Space[];
  groupedMonths: Array<{ billingMonth: string; invoices: Invoice[] }>;
  onTogglePayment: (
    invoiceId: string,
    field: "rentPaid" | "electricityPaid" | "maintenancePaid",
    value: boolean,
    paymentMode?: PaymentMode
  ) => Promise<void>;
  onVoidLatestMonth: (billingMonth: string, invoices: Invoice[]) => Promise<void>;
}

type StatusFilter = "all" | "pending" | "cleared";
type ViewMode = "cards" | "table" | "matrix";

export function MonthlyAccordionLedger({
  propertyName,
  upiId,
  upiPayeeName,
  spaces = [],
  groupedMonths,
  onTogglePayment,
  onVoidLatestMonth,
}: MonthlyAccordionLedgerProps) {
  const { toast } = useToast();
  const { maskINR } = usePrivacy();
  const { onPointerMove, onPointerLeave } = useCursorTorch();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("UPI");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [voidTarget, setVoidTarget] = useState<{
    billingMonth: string;
    invoices: Invoice[];
  } | null>(null);
  const [voiding, setVoiding] = useState(false);

  const phoneBySpaceId = useMemo(
    () => new Map(spaces.map((s) => [s.id, s.phone ?? ""])),
    [spaces]
  );

  if (groupedMonths.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          No monthly bills generated yet for this property. Click{" "}
          <strong>Generate Monthly Bill</strong> to run your first billing cycle.
        </CardContent>
      </Card>
    );
  }

  const latestMonth = groupedMonths[0].billingMonth;
  const normalizedQuery = searchQuery.trim().toLowerCase();

  async function handleSinglePdf(inv: Invoice) {
    setBusyId(`pdf-${inv.id}`);
    try {
      await downloadSingleInvoicePdf(inv, propertyName, {
        upiId,
        upiPayeeName,
      });
      toast(`Downloaded utility PDF for Space ${inv.shop}.`);
    } catch {
      toast("Failed to generate PDF.", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleBulkPdf(billingMonth: string, invoices: Invoice[]) {
    setBusyId(`bulk-${billingMonth}`);
    try {
      await downloadBulkMonthPdf(invoices, propertyName, billingMonth, {
        upiId,
        upiPayeeName,
      });
      toast(`Downloaded bulk PDF (${invoices.length} invoices).`);
    } catch {
      toast("Failed to generate bulk PDF.", "error");
    } finally {
      setBusyId(null);
    }
  }

  function handleCsvExport(billingMonth: string, invoices: Invoice[]) {
    downloadMonthCsv(propertyName, billingMonth, invoices);
    toast(`Exported CSV ledger for ${formatMonthLabel(billingMonth)}.`);
  }

  async function handleCopyReminder(inv: Invoice) {
    const text = buildTenantUtilityReminder(inv, propertyName);
    try {
      await navigator.clipboard.writeText(text);
      toast(`Copied utility reminder for ${inv.businessName}.`);
    } catch {
      toast("Clipboard permission denied.", "error");
    }
  }

  async function handleToggle(
    invoiceId: string,
    field: "rentPaid" | "electricityPaid" | "maintenancePaid",
    nextVal: boolean
  ) {
    const key = `${invoiceId}-${field}`;
    setTogglingKey(key);
    try {
      await onTogglePayment(invoiceId, field, nextVal, paymentMode);
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Failed to update payment status.",
        "error"
      );
    } finally {
      setTogglingKey(null);
    }
  }

  async function confirmVoid() {
    if (!voidTarget) return;
    setVoiding(true);
    try {
      await onVoidLatestMonth(voidTarget.billingMonth, voidTarget.invoices);
      toast(
        `Voided ${formatMonthLabel(voidTarget.billingMonth)} and restored readings.`
      );
      setVoidTarget(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to void month.", "error");
    } finally {
      setVoiding(false);
    }
  }

  function filterInvoices(billingMonth: string, list: Invoice[]): Invoice[] {
    const monthLabel = formatMonthLabel(billingMonth).toLowerCase();
    const monthMatches =
      !normalizedQuery ||
      billingMonth.toLowerCase().includes(normalizedQuery) ||
      monthLabel.includes(normalizedQuery);

    return list.filter((inv) => {
      const status = getPaymentStatus(inv);
      if (statusFilter === "cleared" && status !== "Fully Cleared") return false;
      if (statusFilter === "pending" && status === "Fully Cleared") return false;

      if (!normalizedQuery || monthMatches) return true;
      return (
        inv.shop.toLowerCase().includes(normalizedQuery) ||
        inv.businessName.toLowerCase().includes(normalizedQuery) ||
        inv.tenantName.toLowerCase().includes(normalizedQuery) ||
        inv.type.toLowerCase().includes(normalizedQuery)
      );
    });
  }

  return (
    <>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-border/75 bg-card/85 backdrop-blur-sm px-4 py-3 shadow-[var(--card-shadow)]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search tenant, space, month..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-7 h-8 text-xs bg-background/80"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex flex-wrap rounded-lg border border-border/60 bg-muted/60 p-0.5 text-xs">
            {(
              [
                { id: "all", label: "All" },
                { id: "pending", label: "Pending Dues" },
                { id: "cleared", label: "Fully Cleared" },
              ] as const
            ).map((item) => {
              const selected = statusFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`relative px-2.5 py-1 rounded-md font-semibold transition-colors duration-200 cursor-pointer ${
                    selected
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {selected && (
                    <m.span
                      layoutId="ledger-status-pill"
                      transition={SPRING_PILL}
                      className="absolute inset-0 rounded-md bg-card shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Option A: 3-Tab Segmented View + Payment Mode Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5">
            <HoverTip text="Mode recorded whenever you mark Rent, Electricity, or Maintenance as Paid">
              <Select
                value={paymentMode}
                onValueChange={(v) => v && setPaymentMode(v as PaymentMode)}
              >
                <SelectTrigger className="h-8 w-28 text-xs bg-background/80">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Wallet className="h-3.5 w-3.5 text-primary shrink-0" />
                    <SelectValue>{paymentMode}</SelectValue>
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_MODES.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </HoverTip>
            <InfoHint text="Payment mode stamped automatically when marking a bill Paid" />
          </div>

          <div className="grid grid-cols-3 sm:inline-flex shrink-0 rounded-lg border border-border/60 bg-muted/60 p-0.5 text-xs">
          {(
            [
              {
                id: "cards",
                label: "Cards",
                Icon: LayoutGrid,
                tip: "View invoices as interactive cards with quick toggles",
              },
              {
                id: "table",
                label: "Table",
                Icon: Table2,
                tip: "Compact spreadsheet table view for desktop scanning",
              },
              {
                id: "matrix",
                label: "Audit Matrix",
                Icon: Grid3X3,
                tip: "Side-by-side payment grid for rent, electric, and maintenance",
              },
            ] as const
          ).map(({ id, label, Icon, tip }) => {
            const selected = viewMode === id;
            return (
              <HoverTip key={id} text={tip} className="w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setViewMode(id)}
                  className={`relative inline-flex w-full sm:w-auto items-center justify-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-md font-semibold cursor-pointer transition-colors duration-200 whitespace-nowrap ${
                    selected
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {selected && (
                    <m.span
                      layoutId="ledger-view-pill"
                      transition={SPRING_PILL}
                      className="absolute inset-0 rounded-md bg-card shadow-sm"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                  <span className="relative z-10">{label}</span>
                </button>
              </HoverTip>
            );
          })}
          </div>
        </div>
      </div>

      <Accordion
        key={`${propertyName}-${latestMonth}`}
        defaultValue={[latestMonth]}
        className="space-y-4"
      >
        {groupedMonths.map(({ billingMonth, invoices }, idx) => {
          const isLatest = idx === 0;
          const metrics = calculateDashboardMetrics(invoices);
          const filteredInvoices = filterInvoices(billingMonth, invoices);
          const sample = invoices[0];

          if (normalizedQuery && filteredInvoices.length === 0) {
            return null;
          }

          const rentPaidCount = invoices.filter((i) => i.rentPaid).length;
          const elecPaidCount = invoices.filter((i) => i.electricityPaid).length;
          const maintPaidCount = invoices.filter((i) => i.maintenancePaid).length;
          const monthPct =
            metrics.expectedRevenue > 0
              ? Math.round((metrics.collected / metrics.expectedRevenue) * 100)
              : 0;

          return (
            <AccordionItem
              key={billingMonth}
              value={billingMonth}
              className="rounded-xl border border-border/75 bg-card px-4 sm:px-5"
            >
              <AccordionTrigger className="hover:no-underline py-4">
                <div className="flex flex-1 flex-wrap items-center justify-between gap-3 pr-3 text-left">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold tracking-tight">
                      {formatMonthLabel(billingMonth)}
                    </span>
                    <Badge variant="outline" className="font-mono text-[11px]">
                      {billingMonth}
                    </Badge>
                    {isLatest ? (
                      <Badge className="bg-primary text-primary-foreground hover:bg-primary">
                        Latest
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="gap-1 text-muted-foreground">
                        <Lock className="h-3 w-3" />
                        Locked
                      </Badge>
                    )}

                    <div className="hidden lg:inline-flex items-center gap-1.5 text-[11px] text-muted-foreground ml-1">
                      <span className="px-1.5 py-0.5 rounded-md bg-muted/60">
                        Rent {rentPaidCount}/{invoices.length}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-muted/60">
                        Elec {elecPaidCount}/{invoices.length}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-muted/60">
                        Maint {maintPaidCount}/{invoices.length}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
                    <div className="hidden sm:flex items-center gap-2">
                      <div className="h-1.5 w-16 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-tone-collected-accent"
                          style={{ width: `${monthPct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {monthPct}%
                      </span>
                    </div>
                    <span>
                      Expected: <strong>{maskINR(metrics.expectedRevenue)}</strong>
                    </span>
                    <span className="text-tone-collected">
                      Collected: <strong>{maskINR(metrics.collected)}</strong>
                    </span>
                    <span className="text-tone-outstanding">
                      Outstanding: <strong>{maskINR(metrics.outstanding)}</strong>
                    </span>
                  </div>
                </div>
              </AccordionTrigger>

              <AccordionContent className="space-y-4 pt-2 pb-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/35 p-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground tabular-nums">
                    <span>
                      Master Bill:{" "}
                      <strong className="text-foreground">
                        {maskINR(sample?.masterTotal ?? 0)}
                      </strong>
                    </span>
                    <span>
                      Fixed:{" "}
                      <strong className="text-foreground">
                        {maskINR(sample?.masterFixed ?? 0)}
                      </strong>
                    </span>
                    <span>
                      Rate:{" "}
                      <strong className="text-foreground">
                        {maskINR(sample?.perUnitRate ?? 0, 2)}/kWh
                      </strong>
                    </span>
                    <span>
                      Total Units:{" "}
                      <strong className="text-foreground">
                        {sample?.totalSubUnits ?? 0} kWh
                      </strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <HoverTip text="Download this billing cycle as a CSV spreadsheet">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleCsvExport(billingMonth, invoices)}
                      >
                        <FileSpreadsheet className="mr-1.5 h-4 w-4" />
                        Export CSV
                      </Button>
                    </HoverTip>
                    <HoverTip text="Generate a single PDF containing all invoices for this month">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyId === `bulk-${billingMonth}`}
                        onClick={() => handleBulkPdf(billingMonth, invoices)}
                      >
                        {busyId === `bulk-${billingMonth}` ? (
                          <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                        ) : (
                          <Files className="mr-1.5 h-4 w-4" />
                        )}
                        Bulk PDF ({invoices.length})
                      </Button>
                    </HoverTip>
                    {isLatest ? (
                      <HoverTip text="Delete all invoices in the latest cycle and roll back meter readings">
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={() =>
                            setVoidTarget({ billingMonth, invoices })
                          }
                        >
                          <Trash2 className="mr-1.5 h-4 w-4" />
                          Void Month
                        </Button>
                      </HoverTip>
                    ) : (
                      <HoverTip text="Older cycles stay locked until newer months are voided">
                        <Badge variant="outline" className="py-1.5 px-2.5 gap-1">
                          <Lock className="h-3 w-3" />
                          Sequential Lock
                        </Badge>
                      </HoverTip>
                    )}
                  </div>
                </div>

                {filteredInvoices.length === 0 ? (
                  <div className="rounded-xl border border-dashed py-8 text-center text-xs text-muted-foreground">
                    No spaces match the selected filter for this month.
                  </div>
                ) : viewMode === "matrix" ? (
                  <CollectionSummaryMatrix
                    invoices={filteredInvoices}
                    togglingKey={togglingKey}
                    onTogglePayment={handleToggle}
                  />
                ) : viewMode === "table" ? (
                  <div className="rounded-xl border border-border/80 bg-card shadow-[var(--card-shadow)] overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Space</TableHead>
                          <TableHead className="text-right">Units</TableHead>
                          <TableHead className="text-right">Utility (PDF)</TableHead>
                          <TableHead className="text-right">Rent</TableHead>
                          <TableHead className="text-center">Rent</TableHead>
                          <TableHead className="text-center">Electric</TableHead>
                          <TableHead className="text-center">Maint.</TableHead>
                          <TableHead className="text-right">Status</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredInvoices.map((inv) => {
                          const status = getPaymentStatus(inv);
                          const waHref = buildWhatsAppDeepLink(
                            phoneBySpaceId.get(inv.spaceId),
                            buildTenantUtilityReminder(inv, propertyName)
                          );
                          return (
                            <TableRow key={inv.id}>
                              <TableCell>
                                <div className="font-medium">
                                  #{inv.shop} • {inv.businessName}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {inv.tenantName}
                                </div>
                              </TableCell>
                              <TableCell className="text-right font-mono text-xs tabular-nums">
                                {inv.unitsConsumed} kWh
                              </TableCell>
                              <TableCell className="text-right font-mono font-semibold tabular-nums">
                                {maskINR(inv.totalDue)}
                              </TableCell>
                              <TableCell className="text-right font-mono text-xs tabular-nums">
                                {maskINR(inv.rentAmount)}
                              </TableCell>
                              {(
                                [
                                  ["rentPaid", "Rent", inv.rentPaid, inv.rentPaidAt, inv.rentPaymentMode],
                                  ["electricityPaid", "Electricity", inv.electricityPaid, inv.electricityPaidAt, inv.electricityPaymentMode],
                                  ["maintenancePaid", "Maintenance", inv.maintenancePaid, inv.maintenancePaidAt, inv.maintenancePaymentMode],
                                ] as const
                              ).map(([field, label, active, paidAt, mode]) => (
                                <TableCell key={field} className="text-center">
                                  <HoverTip
                                    text={formatPaymentAuditTooltip(
                                      label,
                                      active,
                                      paidAt,
                                      mode
                                    )}
                                  >
                                    <button
                                      type="button"
                                      disabled={togglingKey === `${inv.id}-${field}`}
                                      onClick={() =>
                                        handleToggle(inv.id, field, !active)
                                      }
                                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                                        active
                                          ? "bg-tone-collected-accent/15 text-tone-collected border-tone-collected-accent/35"
                                          : "bg-muted/50 text-muted-foreground border-border hover:text-foreground"
                                      }`}
                                    >
                                      {active ? "Paid" : "Due"}
                                    </button>
                                  </HoverTip>
                                </TableCell>
                              ))}
                              <TableCell className="text-right">
                                <StatusDotBadge status={status} />
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex items-center gap-1">
                                  {waHref && (
                                    <HoverTip text="Send utility bill directly on WhatsApp">
                                      <a
                                        href={waHref}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`Send WhatsApp reminder to #${inv.shop}`}
                                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-tone-collected hover:bg-tone-collected-accent/15 transition-colors"
                                      >
                                        <MessageCircle className="h-3.5 w-3.5" />
                                      </a>
                                    </HoverTip>
                                  )}
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    title="Copy WhatsApp reminder"
                                    onClick={() => handleCopyReminder(inv)}
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    title="Download Utility PDF"
                                    disabled={busyId === `pdf-${inv.id}`}
                                    onClick={() => handleSinglePdf(inv)}
                                  >
                                    {busyId === `pdf-${inv.id}` ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <FileDown className="h-3.5 w-3.5" />
                                    )}
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {filteredInvoices.map((inv) => {
                      const status = getPaymentStatus(inv);
                      const electricAmount = getInvoiceElectricityAmount(inv);
                      const utilityPaid =
                        inv.electricityPaid && inv.maintenancePaid;
                      const waHref = buildWhatsAppDeepLink(
                        phoneBySpaceId.get(inv.spaceId),
                        buildTenantUtilityReminder(inv, propertyName)
                      );
                      const auditItems = [
                        inv.rentPaid
                          ? {
                              label: "Rent",
                              text: formatPaymentAuditLabel(
                                inv.rentPaidAt,
                                inv.rentPaymentMode
                              ),
                            }
                          : null,
                        inv.electricityPaid
                          ? {
                              label: "Elec",
                              text: formatPaymentAuditLabel(
                                inv.electricityPaidAt,
                                inv.electricityPaymentMode
                              ),
                            }
                          : null,
                        inv.maintenancePaid
                          ? {
                              label: "Maint",
                              text: formatPaymentAuditLabel(
                                inv.maintenancePaidAt,
                                inv.maintenancePaymentMode
                              ),
                            }
                          : null,
                      ].filter(
                        (x): x is { label: string; text: string } =>
                          Boolean(x?.text)
                      );

                      return (
                        <Card
                          key={inv.id}
                          onPointerMove={onPointerMove}
                          onPointerLeave={onPointerLeave}
                          style={
                            {
                              "--torch-color":
                                status === "Fully Cleared"
                                  ? "var(--tone-collected-accent)"
                                  : "var(--primary)",
                            } as CSSProperties
                          }
                          className="cursor-torch relative overflow-hidden flex flex-col justify-between hover:border-primary/40 hover:shadow-[var(--card-shadow-hover)] hover:-translate-y-1"
                        >
                          <CardHeader className="pb-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="px-1.5 py-0.5 rounded-md bg-primary/10 text-primary text-[10px] font-bold font-mono shrink-0">
                                    #{inv.shop}
                                  </span>
                                  <CardTitle className="text-sm sm:text-base font-bold truncate">
                                    {inv.businessName}
                                  </CardTitle>
                                </div>
                                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                                  {inv.type} • {inv.tenantName}
                                </p>
                              </div>
                              <StatusDotBadge status={status} />
                            </div>
                          </CardHeader>

                          <CardContent className="space-y-3.5 flex-1 flex flex-col justify-between">
                            <div className="space-y-3">
                              {/* Clean borderless meter metadata line */}
                              <div className="flex items-center justify-between text-xs pb-2.5 border-b border-border/60">
                                <span className="text-muted-foreground">
                                  Sub-meter ({inv.unitsConsumed} kWh)
                                </span>
                                <span className="font-mono font-semibold tabular-nums">
                                  {inv.prevReading} → {inv.currReading}
                                </span>
                              </div>

                              {/* Clean Amount Tiles (Rent only highlights emerald when PAID) */}
                              <div className="grid grid-cols-2 gap-2.5">
                                <div className="rounded-xl border border-border/60 bg-muted/35 p-2.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                                      Utility (PDF)
                                    </span>
                                    <span
                                      className={`text-[10px] font-semibold ${
                                        utilityPaid
                                          ? "text-tone-collected"
                                          : "text-muted-foreground"
                                      }`}
                                    >
                                      {utilityPaid ? "Paid" : "Due"}
                                    </span>
                                  </div>
                                  <div className="text-base font-bold tabular-nums mt-0.5">
                                    {maskINR(inv.totalDue)}
                                  </div>
                                  <div className="text-[10px] text-muted-foreground tabular-nums">
                                    Elec {maskINR(electricAmount)} + Maint{" "}
                                    {maskINR(inv.maintenance)}
                                  </div>
                                </div>

                                <div
                                  className={`rounded-xl border p-2.5 transition-colors ${
                                    inv.rentPaid
                                      ? "border-tone-collected-accent/30 bg-tone-collected-accent/10"
                                      : "border-border/60 bg-muted/35"
                                  }`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span
                                      className={`text-[10px] uppercase tracking-wider font-semibold ${
                                        inv.rentPaid
                                          ? "text-tone-collected"
                                          : "text-muted-foreground"
                                      }`}
                                    >
                                      Internal Rent
                                    </span>
                                    <span
                                      className={`text-[10px] font-semibold ${
                                        inv.rentPaid
                                          ? "text-tone-collected"
                                          : "text-muted-foreground"
                                      }`}
                                    >
                                      {inv.rentPaid ? "Paid" : "Due"}
                                    </span>
                                  </div>
                                  <div
                                    className={`text-base font-bold tabular-nums mt-0.5 ${
                                      inv.rentPaid ? "text-tone-collected" : ""
                                    }`}
                                  >
                                    {maskINR(inv.rentAmount)}
                                  </div>
                                  <div className="text-[10px] text-muted-foreground">
                                    Ledger only
                                  </div>
                                </div>
                              </div>

                              {/* Tactile Payment Toggles */}
                              <div className="grid grid-cols-3 gap-1.5">
                                {(
                                  [
                                    ["rentPaid", "Rent", inv.rentPaid, inv.rentPaidAt, inv.rentPaymentMode],
                                    [
                                      "electricityPaid",
                                      "Electric",
                                      inv.electricityPaid,
                                      inv.electricityPaidAt,
                                      inv.electricityPaymentMode,
                                    ],
                                    [
                                      "maintenancePaid",
                                      "Maint.",
                                      inv.maintenancePaid,
                                      inv.maintenancePaidAt,
                                      inv.maintenancePaymentMode,
                                    ],
                                  ] as const
                                ).map(([field, label, active, paidAt, mode]) => {
                                  const isBusy =
                                    togglingKey === `${inv.id}-${field}`;
                                  return (
                                    <HoverTip
                                      key={field}
                                      className="w-full"
                                      text={formatPaymentAuditTooltip(
                                        label,
                                        active,
                                        paidAt,
                                        mode
                                      )}
                                    >
                                      <m.button
                                        type="button"
                                        whileTap={{ scale: 0.95 }}
                                        disabled={isBusy}
                                        onClick={() =>
                                          handleToggle(inv.id, field, !active)
                                        }
                                        className={`w-full inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                                          active
                                            ? "bg-tone-collected-accent/15 text-tone-collected border-tone-collected-accent/35"
                                            : "bg-background text-muted-foreground border-border hover:text-foreground hover:bg-muted/60"
                                        }`}
                                      >
                                        {isBusy ? (
                                          <Loader2 className="h-3 w-3 animate-spin" />
                                        ) : (
                                          active && <Check className="h-3 w-3" />
                                        )}
                                        {label}
                                      </m.button>
                                    </HoverTip>
                                  );
                                })}
                              </div>

                              {auditItems.length > 0 && (
                                <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[10px] text-muted-foreground tabular-nums">
                                  {auditItems.map((a) => (
                                    <span key={a.label}>
                                      <span className="font-semibold text-tone-collected">
                                        {a.label}:
                                      </span>{" "}
                                      {a.text}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 pt-2.5 border-t border-border/60">
                              {waHref && (
                                <HoverTip text="Send pre-filled utility bill on WhatsApp">
                                  <a
                                    href={waHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex h-8 items-center justify-center gap-1 rounded-md border border-tone-collected-accent/35 bg-tone-collected-accent/12 px-2.5 text-xs font-semibold text-tone-collected hover:bg-tone-collected-accent/20 transition-colors shrink-0"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    <span>WhatsApp</span>
                                  </a>
                                </HoverTip>
                              )}
                              <HoverTip
                                className="flex-1"
                                text={
                                  waHref
                                    ? "Copy utility bill text to clipboard"
                                    : "Copy bill text (add phone in Spaces for 1-click WhatsApp)"
                                }
                              >
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="w-full"
                                  onClick={() => handleCopyReminder(inv)}
                                >
                                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                                  {waHref ? "Copy" : "Copy Reminder"}
                                </Button>
                              </HoverTip>
                              <Button
                                type="button"
                                variant="default"
                                size="sm"
                                className="flex-1"
                                disabled={busyId === `pdf-${inv.id}`}
                                onClick={() => handleSinglePdf(inv)}
                              >
                                {busyId === `pdf-${inv.id}` ? (
                                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <FileDown className="mr-1.5 h-3.5 w-3.5" />
                                )}
                                Utility PDF
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>

      <Dialog
        open={Boolean(voidTarget)}
        onOpenChange={(open) => {
          if (!open && !voiding) setVoidTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Void {voidTarget ? formatMonthLabel(voidTarget.billingMonth) : ""}?
            </DialogTitle>
            <DialogDescription>
              This will permanently delete all{" "}
              <strong>{voidTarget?.invoices.length ?? 0}</strong> invoices for{" "}
              <strong>{voidTarget?.billingMonth}</strong> and roll back each space&apos;s{" "}
              <code>lastReading</code> to its previous reading.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={voiding}
              onClick={() => setVoidTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={voiding}
              onClick={confirmVoid}
            >
              {voiding && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm Void Month
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
