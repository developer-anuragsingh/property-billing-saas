"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { AnimatePresence, m } from "motion/react";
import {
  ArrowUpDown,
  Building2,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  FileSpreadsheet,
  IndianRupee,
  Loader2,
  Search,
  Users,
  Wallet,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { HoverTip, InfoHint } from "@/components/ui/tooltip";
import { WhatsAppActionButton } from "@/components/ui/whatsapp-action-button";
import { StatusDotBadge } from "@/components/ledger/collection-summary-matrix";
import { usePrivacy } from "@/components/privacy/privacy-provider";
import { AnimatedINR } from "@/components/ui/animated-number";
import { SPRING_PILL } from "@/components/motion/motion-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PillSwitch } from "@/components/ui/pill-switch";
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
import { useToast } from "@/components/ui/toast-provider";
import { useCursorTorch, useScrollSpotlight } from "@/lib/use-scroll-spotlight";
import {
  formatMonthLabel,
  getInvoiceElectricityAmount,
  getInvoiceMaintenanceShare,
  getInvoiceRemainingUtilityDue,
  getPaymentStatus,
} from "@/lib/billing-math";
import {
  formatPaymentAuditLabel,
  formatPaymentAuditTooltip,
  resolveSpaceWhatsAppContacts,
} from "@/lib/export-utils";
import {
  buildTenantConsolidatedPendingMessage,
  buildTenantPaymentSummaries,
  calculateSummaryTotals,
  downloadTenantSummaryCsv,
  filterAndSortTenantSummaries,
  getCutoffBillingMonth,
  SUMMARY_TIME_RANGES,
  type ComponentPaymentAggregate,
  type SummaryComponentFilter,
  type SummarySortBy,
  type SummaryTimeRange,
  type TenantPaymentSummary,
} from "@/lib/tenant-summary";
import {
  PAYMENT_MODES,
  type Invoice,
  type PaymentMode,
  type Property,
  type Space,
} from "@/types/billing";

interface TenantPaymentSummaryViewProps {
  activeProperty: Property | null;
  activeProperties: Property[];
  spaces: Space[];
  allLandlordSpaces?: Space[];
  currentPropertyInvoices: Invoice[];
  allLandlordInvoices: Invoice[];
  allInvoicesLoading: boolean;
  propertyScope: "current" | "all";
  onPropertyScopeChange: (scope: "current" | "all") => void;
  onTogglePayment: (
    invoiceId: string,
    field: "rentPaid" | "electricityPaid" | "maintenancePaid",
    value: boolean,
    paymentMode?: PaymentMode
  ) => Promise<void>;
}

const SORT_LABELS: Record<SummarySortBy, string> = {
  due_desc: "Highest Pending",
  paid_desc: "Highest Paid",
  shop_asc: "Space #",
  name_asc: "Tenant Name",
};

const COMPONENT_FILTERS: Array<{
  id: SummaryComponentFilter;
  label: string;
  tip: string;
}> = [
  { id: "all", label: "All Tenants", tip: "Show every billed tenant in this range" },
  { id: "rent_due", label: "Rent Due", tip: "Only tenants with unpaid monthly rent" },
  {
    id: "electricity_due",
    label: "Electricity Due",
    tip: "Only tenants with unpaid electricity bills",
  },
  {
    id: "maintenance_due",
    label: "Maintenance Due",
    tip: "Only tenants with unpaid maintenance charges",
  },
  { id: "cleared", label: "Fully Cleared", tip: "Tenants with zero pending dues" },
];

function ComponentStatusPill({
  agg,
  monthsCount,
  maskINR,
}: {
  agg: ComponentPaymentAggregate;
  monthsCount: number;
  maskINR: (amount: number, decimals?: number) => string;
}) {
  const allPaid = agg.dueCount === 0;
  return (
    <div className="space-y-0.5 tabular-nums">
      <div
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold border ${
          allPaid
            ? "bg-tone-collected-accent/12 text-tone-collected border-tone-collected-accent/25"
            : "bg-tone-outstanding-accent/12 text-tone-outstanding border-tone-outstanding-accent/30"
        }`}
      >
        <span>
          {agg.paidCount}/{monthsCount} Paid
        </span>
      </div>
      <div className="text-[11px] font-mono text-muted-foreground">
        {allPaid ? "Settled" : `Due ${maskINR(agg.dueAmount)}`}
      </div>
    </div>
  );
}

export function TenantPaymentSummaryView({
  activeProperty,
  activeProperties,
  spaces,
  allLandlordSpaces,
  currentPropertyInvoices,
  allLandlordInvoices,
  allInvoicesLoading,
  propertyScope,
  onPropertyScopeChange,
  onTogglePayment,
}: TenantPaymentSummaryViewProps) {
  const { maskINR } = usePrivacy();
  const { toast } = useToast();
  const { setCardRef, setMeshRef } = useScrollSpotlight(4, 280);
  const { onPointerMove, onPointerLeave } = useCursorTorch();

  const [timeRange, setTimeRange] = useState<SummaryTimeRange>("6m");
  const [componentFilter, setComponentFilter] =
    useState<SummaryComponentFilter>("all");
  const [sortBy, setSortBy] = useState<SummarySortBy>("due_desc");
  const [searchQuery, setSearchQuery] = useState("");
  const [includeArchivedSpaces, setIncludeArchivedSpaces] = useState(true);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("UPI");

  const activePropertyIds = useMemo(
    () => new Set(activeProperties.map((p) => p.id)),
    [activeProperties]
  );

  const propertyNamesById = useMemo(
    () => new Map(activeProperties.map((p) => [p.id, p.name])),
    [activeProperties]
  );

  const spacesById = useMemo(() => {
    const source =
      propertyScope === "all" && allLandlordSpaces ? allLandlordSpaces : spaces;
    return new Map(source.map((s) => [s.id, s]));
  }, [propertyScope, allLandlordSpaces, spaces]);

  const scopedSourceInvoices = useMemo(() => {
    if (propertyScope === "all") {
      return allLandlordInvoices.filter((inv) =>
        activePropertyIds.has(inv.propertyId)
      );
    }
    return currentPropertyInvoices;
  }, [
    propertyScope,
    allLandlordInvoices,
    activePropertyIds,
    currentPropertyInvoices,
  ]);

  const rawSummaries = useMemo(
    () =>
      buildTenantPaymentSummaries({
        invoices: scopedSourceInvoices,
        propertyNamesById,
        spacesById,
        range: timeRange,
      }),
    [scopedSourceInvoices, propertyNamesById, spacesById, timeRange]
  );

  const archivedSpacesCount = useMemo(
    () => rawSummaries.filter((item) => item.spaceStatus === "Deleted").length,
    [rawSummaries]
  );

  const visibleSummaries = useMemo(
    () =>
      filterAndSortTenantSummaries(rawSummaries, {
        componentFilter,
        searchQuery,
        sortBy,
        includeArchivedSpaces,
      }),
    [
      rawSummaries,
      componentFilter,
      searchQuery,
      sortBy,
      includeArchivedSpaces,
    ]
  );

  const totals = useMemo(
    () => calculateSummaryTotals(visibleSummaries),
    [visibleSummaries]
  );

  const activeRangeMeta =
    SUMMARY_TIME_RANGES.find((r) => r.id === timeRange) ??
    SUMMARY_TIME_RANGES[1];
  const cutoffMonth = useMemo(() => getCutoffBillingMonth(timeRange), [timeRange]);
  const scopeLabel =
    propertyScope === "all"
      ? `All Active Properties (${activeProperties.length})`
      : activeProperty?.name ?? "Selected Property";

  async function handleToggleCell(
    invoiceId: string,
    field: "rentPaid" | "electricityPaid" | "maintenancePaid",
    nextValue: boolean
  ) {
    const busyKey = `${invoiceId}-${field}`;
    setTogglingKey(busyKey);
    try {
      await onTogglePayment(invoiceId, field, nextValue, paymentMode);
    } finally {
      setTogglingKey(null);
    }
  }

  async function handleCopyReminder(summary: TenantPaymentSummary) {
    const msg = buildTenantConsolidatedPendingMessage(
      summary,
      activeRangeMeta.label
    );
    await navigator.clipboard.writeText(msg);
    toast(
      `Copied pending payment summary for #${summary.shop} (${summary.tenantName}).`
    );
  }

  function handleExportCsv() {
    if (visibleSummaries.length === 0) {
      toast("No tenant records match the current filters.", "info");
      return;
    }
    downloadTenantSummaryCsv(
      visibleSummaries,
      scopeLabel,
      timeRange,
      activeRangeMeta.label
    );
    toast(`Exported ${visibleSummaries.length} tenant summary rows to CSV.`);
  }

  const rentPct =
    totals.rent.totalAmount > 0
      ? Math.round((totals.rent.paidAmount / totals.rent.totalAmount) * 100)
      : 0;
  const elecPct =
    totals.electricity.totalAmount > 0
      ? Math.round(
          (totals.electricity.paidAmount / totals.electricity.totalAmount) * 100
        )
      : 0;
  const maintPct =
    totals.maintenance.totalAmount > 0
      ? Math.round(
          (totals.maintenance.paidAmount / totals.maintenance.totalAmount) * 100
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Filter & Scope Toolbar Card */}
      <Card>
        <CardContent className="p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mr-1">
                <CalendarRange className="h-3.5 w-3.5 text-primary" />
                <span>Timeframe:</span>
                <InfoHint text="Filter payment totals across the selected lookback period." />
              </span>
              <div className="inline-flex flex-wrap rounded-xl border border-border/70 bg-muted/50 p-1 gap-1 text-xs">
                {SUMMARY_TIME_RANGES.map((opt) => {
                  const selected = timeRange === opt.id;
                  return (
                    <HoverTip key={opt.id} text={`Show bills from ${opt.label.toLowerCase()}`}>
                      <button
                        type="button"
                        onClick={() => setTimeRange(opt.id)}
                        className={`relative px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors duration-200 ${
                          selected
                            ? "text-primary-foreground"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {selected && (
                          <m.span
                            layoutId="summary-timeframe-pill"
                            transition={SPRING_PILL}
                            className="absolute inset-0 rounded-lg bg-primary shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{opt.shortLabel}</span>
                      </button>
                    </HoverTip>
                  );
                })}
              </div>
              <span className="text-xs text-muted-foreground">
                {cutoffMonth
                  ? `From ${formatMonthLabel(cutoffMonth)} onwards`
                  : "Complete billing history"}
              </span>
            </div>

            {/* Property Scope Selector */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-border/70 bg-muted/50 p-1 gap-1 text-xs">
                <HoverTip text="View tenant totals only for the currently selected property">
                  <button
                    type="button"
                    onClick={() => onPropertyScopeChange("current")}
                    className={`relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors duration-200 ${
                      propertyScope === "current"
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {propertyScope === "current" && (
                      <m.span
                        layoutId="summary-scope-pill"
                        transition={SPRING_PILL}
                        className="absolute inset-0 rounded-lg bg-card shadow-xs"
                      />
                    )}
                    <Building2 className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10">Current Property</span>
                  </button>
                </HoverTip>
                <HoverTip text="Combine tenant payment summaries across all active properties">
                  <button
                    type="button"
                    onClick={() => onPropertyScopeChange("all")}
                    className={`relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors duration-200 ${
                      propertyScope === "all"
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {propertyScope === "all" && (
                      <m.span
                        layoutId="summary-scope-pill"
                        transition={SPRING_PILL}
                        className="absolute inset-0 rounded-lg bg-card shadow-xs"
                      />
                    )}
                    <Users className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10">All Active ({activeProperties.length})</span>
                  </button>
                </HoverTip>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/60">
            {/* Component Status Filter Pills */}
            <div className="inline-flex flex-wrap rounded-xl border border-border/70 bg-muted/40 p-1 gap-1 text-xs">
              {COMPONENT_FILTERS.map((opt) => {
                const selected = componentFilter === opt.id;
                return (
                  <HoverTip key={opt.id} text={opt.tip}>
                    <button
                      type="button"
                      onClick={() => setComponentFilter(opt.id)}
                      className={`relative px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors duration-200 ${
                        selected
                          ? "text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {selected && (
                        <m.span
                          layoutId="summary-component-pill"
                          transition={SPRING_PILL}
                          className="absolute inset-0 rounded-lg bg-card shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{opt.label}</span>
                    </button>
                  </HoverTip>
                );
              })}
            </div>

            {/* Search, Sort, Deleted Units Toggle & CSV Export */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-52 sm:w-60">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tenant, shop..."
                  className="h-8 pl-8 pr-7 text-xs bg-background"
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

              <HoverTip text="Choose how tenant rows are ordered in this summary">
                <Select
                  value={sortBy}
                  onValueChange={(v) => {
                    if (v) setSortBy(v as SummarySortBy);
                  }}
                >
                  <SelectTrigger className="h-8 w-44 text-xs bg-background">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <SelectValue placeholder="Sort by">
                        {SORT_LABELS[sortBy]}
                      </SelectValue>
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="due_desc">Highest Pending</SelectItem>
                    <SelectItem value="paid_desc">Highest Paid</SelectItem>
                    <SelectItem value="shop_asc">Space #</SelectItem>
                    <SelectItem value="name_asc">Tenant Name</SelectItem>
                  </SelectContent>
                </Select>
              </HoverTip>

              <HoverTip text="Mode recorded whenever you mark Rent, Electricity, or Maintenance as Paid">
                <Select
                  value={paymentMode}
                  onValueChange={(v) => v && setPaymentMode(v as PaymentMode)}
                >
                  <SelectTrigger className="h-8 w-28 text-xs bg-background">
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

              <div className="inline-flex items-center gap-2 rounded-lg border border-border/70 bg-background px-2.5 py-1 text-xs">
                <PillSwitch
                  checked={includeArchivedSpaces}
                  onCheckedChange={setIncludeArchivedSpaces}
                  label={
                    archivedSpacesCount > 0
                      ? `Deleted Units (${archivedSpacesCount})`
                      : "Deleted Units"
                  }
                  ariaLabel="Include deleted units from historical bills"
                />
                <InfoHint text="Show past tenants or deleted shops/offices so old bills stay visible." />
              </div>

              <HoverTip text="Download filtered tenant summary as a CSV spreadsheet">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={handleExportCsv}
                >
                  <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
                  Export CSV
                </Button>
              </HoverTip>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4 Theme-Aware Component Summary Cards with Combo 1 + Cursor Torch */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Monthly Rent */}
        <Card
          ref={setCardRef(0)}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          style={
            {
              "--glow": "var(--primary)",
              "--torch-color": "var(--primary)",
            } as CSSProperties
          }
          className="edge-spotlight cursor-torch relative overflow-hidden hover:border-primary/45 hover:shadow-[var(--card-shadow-hover)] hover:-translate-y-1"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/15 blur-2xl"
          />
          <div
            ref={setMeshRef(0)}
            aria-hidden="true"
            className="dot-mesh-tr pointer-events-none absolute right-0 top-0 h-24 w-36 text-primary opacity-40"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
            style={{
              background:
                "linear-gradient(90deg, transparent calc(var(--beam-center, 88%) - 26%), var(--primary) var(--beam-center, 88%), transparent calc(var(--beam-center, 88%) + 20%))",
            }}
          />
          <CardHeader className="relative z-10 flex flex-row items-center justify-between pb-1.5">
            <CardTitle className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <IndianRupee className="h-3.5 w-3.5 text-primary" />
              <span>Monthly Rent ({activeRangeMeta.shortLabel})</span>
              <InfoHint text="Total rent collected vs pending across the selected timeframe." />
            </CardTitle>
            <span className="rounded-full bg-tone-collected-accent/12 px-2 py-0.5 text-[10px] font-semibold text-tone-collected tabular-nums">
              {rentPct}%
            </span>
          </CardHeader>
          <CardContent className="relative z-10 space-y-1.5">
            <div className="text-2xl font-semibold tracking-tight text-tone-collected tabular-nums leading-none">
              <AnimatedINR value={totals.rent.paidAmount} />
            </div>
            <div className="text-xs text-muted-foreground tabular-nums flex items-center justify-between">
              <span>
                {totals.rent.paidCount}/{totals.rent.paidCount + totals.rent.dueCount} bills paid
              </span>
              <span className="font-mono text-tone-outstanding">
                Due {maskINR(totals.rent.dueAmount)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* 2. Electricity Bill */}
        <Card
          ref={setCardRef(1)}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          style={
            {
              "--glow": "var(--tone-collected-accent)",
              "--torch-color": "var(--tone-collected-accent)",
            } as CSSProperties
          }
          className="edge-spotlight cursor-torch relative overflow-hidden hover:border-tone-collected-accent/45 hover:shadow-[var(--card-shadow-hover)] hover:-translate-y-1"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-tone-collected-accent/15 blur-2xl"
          />
          <div
            ref={setMeshRef(1)}
            aria-hidden="true"
            className="dot-mesh-tr pointer-events-none absolute right-0 top-0 h-24 w-36 text-tone-collected-accent opacity-40"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
            style={{
              background:
                "linear-gradient(90deg, transparent calc(var(--beam-center, 88%) - 26%), var(--tone-collected-accent) var(--beam-center, 88%), transparent calc(var(--beam-center, 88%) + 20%))",
            }}
          />
          <CardHeader className="relative z-10 flex flex-row items-center justify-between pb-1.5">
            <CardTitle className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Zap className="h-3.5 w-3.5 text-primary" />
              <span>Electricity Bill ({activeRangeMeta.shortLabel})</span>
              <InfoHint text="Total electricity charges collected vs pending across the timeframe." />
            </CardTitle>
            <span className="rounded-full bg-tone-collected-accent/12 px-2 py-0.5 text-[10px] font-semibold text-tone-collected tabular-nums">
              {elecPct}%
            </span>
          </CardHeader>
          <CardContent className="relative z-10 space-y-1.5">
            <div className="text-2xl font-semibold tracking-tight text-tone-collected tabular-nums leading-none">
              <AnimatedINR value={totals.electricity.paidAmount} />
            </div>
            <div className="text-xs text-muted-foreground tabular-nums flex items-center justify-between">
              <span>
                {totals.electricity.paidCount}/
                {totals.electricity.paidCount + totals.electricity.dueCount} bills paid
              </span>
              <span className="font-mono text-tone-outstanding">
                Due {maskINR(totals.electricity.dueAmount)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* 3. Maintenance Charges */}
        <Card
          ref={setCardRef(2)}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          style={
            {
              "--glow": "var(--tone-outstanding-accent)",
              "--torch-color": "var(--tone-outstanding-accent)",
            } as CSSProperties
          }
          className="edge-spotlight cursor-torch relative overflow-hidden hover:border-tone-outstanding-accent/45 hover:shadow-[var(--card-shadow-hover)] hover:-translate-y-1"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-tone-outstanding-accent/15 blur-2xl"
          />
          <div
            ref={setMeshRef(2)}
            aria-hidden="true"
            className="dot-mesh-tr pointer-events-none absolute right-0 top-0 h-24 w-36 text-tone-outstanding-accent opacity-40"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
            style={{
              background:
                "linear-gradient(90deg, transparent calc(var(--beam-center, 88%) - 26%), var(--tone-outstanding-accent) var(--beam-center, 88%), transparent calc(var(--beam-center, 88%) + 20%))",
            }}
          />
          <CardHeader className="relative z-10 flex flex-row items-center justify-between pb-1.5">
            <CardTitle className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Wrench className="h-3.5 w-3.5 text-primary" />
              <span>Maintenance ({activeRangeMeta.shortLabel})</span>
              <InfoHint text="Total maintenance charges collected vs pending across the timeframe." />
            </CardTitle>
            <span className="rounded-full bg-tone-collected-accent/12 px-2 py-0.5 text-[10px] font-semibold text-tone-collected tabular-nums">
              {maintPct}%
            </span>
          </CardHeader>
          <CardContent className="relative z-10 space-y-1.5">
            <div className="text-2xl font-semibold tracking-tight text-tone-collected tabular-nums leading-none">
              <AnimatedINR value={totals.maintenance.paidAmount} />
            </div>
            <div className="text-xs text-muted-foreground tabular-nums flex items-center justify-between">
              <span>
                {totals.maintenance.paidCount}/
                {totals.maintenance.paidCount + totals.maintenance.dueCount} bills paid
              </span>
              <span className="font-mono text-tone-outstanding">
                Due {maskINR(totals.maintenance.dueAmount)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* 4. Overall Tenant Clearance */}
        <Card
          ref={setCardRef(3)}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          style={
            {
              "--glow": "var(--primary)",
              "--torch-color": "var(--primary)",
            } as CSSProperties
          }
          className="edge-spotlight cursor-torch relative overflow-hidden hover:border-primary/45 hover:shadow-[var(--card-shadow-hover)] hover:-translate-y-1"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/15 blur-2xl"
          />
          <div
            ref={setMeshRef(3)}
            aria-hidden="true"
            className="dot-mesh-tr pointer-events-none absolute right-0 top-0 h-24 w-36 text-primary opacity-40"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
            style={{
              background:
                "linear-gradient(90deg, transparent calc(var(--beam-center, 88%) - 26%), var(--primary) var(--beam-center, 88%), transparent calc(var(--beam-center, 88%) + 20%))",
            }}
          />
          <CardHeader className="relative z-10 flex flex-row items-center justify-between pb-1.5">
            <CardTitle className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
              <span>Tenants Cleared</span>
              <InfoHint text="Tenants who have paid all rent, electricity, and maintenance bills." />
            </CardTitle>
            <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
              {totals.totalInvoices} bill{totals.totalInvoices === 1 ? "" : "s"}
            </span>
          </CardHeader>
          <CardContent className="relative z-10 space-y-1.5">
            <div className="text-2xl font-semibold tracking-tight tabular-nums leading-none">
              {totals.clearedTenants} / {totals.totalTenants}
            </div>
            <div className="text-xs text-muted-foreground tabular-nums flex items-center justify-between">
              <span>Total Outstanding</span>
              <span className="font-mono font-semibold text-tone-outstanding">
                <AnimatedINR value={totals.totalDue} />
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tenant Summary Table / Cards */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border/60 bg-muted/25 py-3 px-4 flex flex-row flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold">
                Tenant Payment Summary — {scopeLabel}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {activeRangeMeta.label} • Click any tenant row to inspect or mark
                individual monthly bills
              </p>
            </div>
          </div>
          <Badge variant="outline" className="font-mono text-xs tabular-nums">
            {visibleSummaries.length} tenant record
            {visibleSummaries.length === 1 ? "" : "s"}
          </Badge>
        </CardHeader>

        {propertyScope === "all" && allInvoicesLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : visibleSummaries.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            No tenant billing records found for {activeRangeMeta.label} with the
            current filters.
          </div>
        ) : (
          <>
            {/* Mobile Cards View */}
            <div className="lg:hidden divide-y divide-border">
              {visibleSummaries.map((item) => {
                const isOpen = expandedKey === item.key;
                return (
                  <div key={item.key} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedKey(isOpen ? null : item.key)
                        }
                        className="text-left min-w-0 flex-1 space-y-0.5 cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isOpen ? (
                            <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold font-mono">
                            #{item.shop}
                          </span>
                          <span className="font-semibold text-sm truncate">
                            {item.businessName}
                          </span>
                          {propertyScope === "all" && (
                            <Badge variant="outline" className="text-[10px]">
                              {item.propertyName}
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground pl-5">
                          {item.tenantName} • {item.monthsCount} month
                          {item.monthsCount === 1 ? "" : "s"}
                        </div>
                      </button>
                      <StatusDotBadge status={item.overallStatus} />
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-lg border border-border/60 bg-muted/25 p-2">
                        <div className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">
                          Rent
                        </div>
                        <ComponentStatusPill
                          agg={item.rent}
                          monthsCount={item.monthsCount}
                          maskINR={maskINR}
                        />
                      </div>
                      <div className="rounded-lg border border-border/60 bg-muted/25 p-2">
                        <div className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">
                          Electric
                        </div>
                        <ComponentStatusPill
                          agg={item.electricity}
                          monthsCount={item.monthsCount}
                          maskINR={maskINR}
                        />
                      </div>
                      <div className="rounded-lg border border-border/60 bg-muted/25 p-2">
                        <div className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">
                          Maint.
                        </div>
                        <ComponentStatusPill
                          agg={item.maintenance}
                          monthsCount={item.monthsCount}
                          maskINR={maskINR}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                      <span className="text-muted-foreground">
                        Pending:{" "}
                        <strong className="font-mono text-tone-outstanding">
                          {maskINR(item.totalDue)}
                        </strong>
                      </span>
                      {item.totalDue > 0 && (() => {
                        const pendingMessage =
                          buildTenantConsolidatedPendingMessage(
                            item,
                            activeRangeMeta.label
                          );
                        const hasWaRecipient =
                          resolveSpaceWhatsAppContacts({
                            name: item.tenantName,
                            phone: item.phone,
                            whatsappContacts: item.whatsappContacts,
                          }).length > 0;
                        return (
                          <div className="inline-flex items-center gap-1.5">
                            <WhatsAppActionButton
                              phone={item.phone}
                              contacts={item.whatsappContacts}
                              contactFallbackName={item.tenantName}
                              message={pendingMessage}
                              recipientLabel={`#${item.shop} • ${item.businessName}`}
                              variant="compact"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => void handleCopyReminder(item)}
                            >
                              <Copy className="mr-1 h-3 w-3" />
                              {hasWaRecipient ? "Copy" : "Copy Pending Summary"}
                            </Button>
                          </div>
                        );
                      })()}
                    </div>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <m.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="rounded-xl border border-border/70 bg-muted/20 p-2.5 space-y-2">
                            {item.invoices.map((inv) => {
                              const elecAmount = getInvoiceElectricityAmount(inv);
                              const maintShare = getInvoiceMaintenanceShare(inv);
                              const isCarriedForward = Boolean(inv.carriedForwardToMonth);
                              const partialPaid = Math.max(0, inv.utilityPartialPaid ?? 0);
                              const remainingUtil = getInvoiceRemainingUtilityDue(inv);
                              const utilDone =
                                inv.totalDue === 0 ||
                                (inv.electricityPaid && inv.maintenancePaid);
                              return (
                                <div
                                  key={inv.id}
                                  className="rounded-lg border border-border/60 bg-card p-2.5 space-y-2 text-xs"
                                >
                                  <div className="flex items-center justify-between font-semibold gap-2">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span>{formatMonthLabel(inv.billingMonth)}</span>
                                      {isCarriedForward && (
                                        <Badge
                                          variant="outline"
                                          className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px]"
                                        >
                                          Moved → {formatMonthLabel(inv.carriedForwardToMonth!)}
                                        </Badge>
                                      )}
                                      {partialPaid > 0 && !utilDone && !isCarriedForward && (
                                        <Badge
                                          variant="outline"
                                          className="border-primary/40 bg-primary/10 text-primary text-[10px]"
                                        >
                                          Partial {maskINR(partialPaid)} • Bal {maskINR(remainingUtil)}
                                        </Badge>
                                      )}
                                    </div>
                                    <span className="font-mono text-muted-foreground shrink-0">
                                      {inv.unitsConsumed} kWh
                                    </span>
                                  </div>
                                  {((inv.carryForwardAmount ?? 0) !== 0 ||
                                    (inv.deductionTotal ?? 0) > 0) && (
                                    <div className="flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
                                      {(inv.carryForwardAmount ?? 0) !== 0 && (
                                        <span>
                                          Prev Bal:{" "}
                                          {(inv.carryForwardAmount ?? 0) > 0 ? "+" : "-"}
                                          {maskINR(Math.abs(inv.carryForwardAmount ?? 0))}
                                        </span>
                                      )}
                                      {(inv.deductionTotal ?? 0) > 0 && (
                                        <span className="text-emerald-600 dark:text-emerald-400">
                                          Deducted: -{maskINR(inv.deductionTotal ?? 0)}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  <div className="grid grid-cols-3 gap-1.5">
                                    {(
                                      [
                                        ["rentPaid", "Rent", inv.rentPaid, inv.rentAmount, inv.rentPaidAt, inv.rentPaymentMode],
                                        [
                                          "electricityPaid",
                                          "Elec",
                                          inv.electricityPaid,
                                          elecAmount,
                                          inv.electricityPaidAt,
                                          inv.electricityPaymentMode,
                                        ],
                                        [
                                          "maintenancePaid",
                                          "Maint",
                                          inv.maintenancePaid,
                                          maintShare,
                                          inv.maintenancePaidAt,
                                          inv.maintenancePaymentMode,
                                        ],
                                      ] as const
                                    ).map(([field, label, active, amt, paidAt, mode]) => {
                                      const isBusy =
                                        togglingKey === `${inv.id}-${field}`;
                                      const lockedByCf =
                                        field !== "rentPaid" && isCarriedForward;
                                      const auditLabel = active
                                        ? formatPaymentAuditLabel(paidAt, mode)
                                        : null;
                                      return (
                                        <m.button
                                          key={field}
                                          type="button"
                                          whileTap={{ scale: 0.95 }}
                                          disabled={isBusy || lockedByCf}
                                          onClick={() =>
                                            void handleToggleCell(
                                              inv.id,
                                              field,
                                              !active
                                            )
                                          }
                                          className={`rounded-md border px-2 py-1 text-left transition-colors ${
                                            lockedByCf
                                              ? "opacity-60 cursor-not-allowed bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                              : active
                                                ? "cursor-pointer bg-tone-collected-accent/15 text-tone-collected border-tone-collected-accent/35"
                                                : "cursor-pointer bg-background text-muted-foreground border-border"
                                          }`}
                                        >
                                          <div className="flex items-center justify-between font-semibold">
                                            <span>{label}</span>
                                            {isBusy ? (
                                              <Loader2 className="h-3 w-3 animate-spin" />
                                            ) : (
                                              <span>
                                                {lockedByCf
                                                  ? "Moved"
                                                  : active
                                                    ? "Paid"
                                                    : "Due"}
                                              </span>
                                            )}
                                          </div>
                                          <div className="font-mono text-[10px]">
                                            {maskINR(amt)}
                                          </div>
                                          {auditLabel && (
                                            <div className="text-[10px] opacity-80 truncate">
                                              {auditLabel}
                                            </div>
                                          )}
                                        </m.button>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </m.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>

            {/* Desktop Expandable Table View */}
            <div className="hidden lg:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tenant / Space</TableHead>
                    <TableHead>Monthly Rent</TableHead>
                    <TableHead>Electricity Bill</TableHead>
                    <TableHead>Maintenance</TableHead>
                    <TableHead className="text-right">Paid / Pending</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleSummaries.map((item) => {
                    const isOpen = expandedKey === item.key;
                    const pendingMessage =
                      item.totalDue > 0
                        ? buildTenantConsolidatedPendingMessage(
                            item,
                            activeRangeMeta.label
                          )
                        : null;
                    return (
                      <FragmentRows
                        key={item.key}
                        item={item}
                        isOpen={isOpen}
                        pendingMessage={pendingMessage}
                        showPropertyBadge={propertyScope === "all"}
                        togglingKey={togglingKey}
                        maskINR={maskINR}
                        onToggleExpand={() =>
                          setExpandedKey(isOpen ? null : item.key)
                        }
                        onTogglePayment={handleToggleCell}
                        onCopyReminder={() => void handleCopyReminder(item)}
                      />
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

function FragmentRows({
  item,
  isOpen,
  pendingMessage,
  showPropertyBadge,
  togglingKey,
  maskINR,
  onToggleExpand,
  onTogglePayment,
  onCopyReminder,
}: {
  item: TenantPaymentSummary;
  isOpen: boolean;
  pendingMessage: string | null;
  showPropertyBadge: boolean;
  togglingKey: string | null;
  maskINR: (amount: number, decimals?: number) => string;
  onToggleExpand: () => void;
  onTogglePayment: (
    invoiceId: string,
    field: "rentPaid" | "electricityPaid" | "maintenancePaid",
    value: boolean
  ) => Promise<void>;
  onCopyReminder: () => void;
}) {
  return (
    <>
      <TableRow
        onClick={onToggleExpand}
        className="cursor-pointer hover:bg-muted/35"
      >
        <TableCell>
          <div className="flex items-start gap-2">
            <span className="mt-0.5 text-muted-foreground">
              {isOpen ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold font-mono">
                  #{item.shop}
                </span>
                <span className="font-semibold">{item.businessName}</span>
                {showPropertyBadge && (
                  <Badge variant="outline" className="text-[10px]">
                    {item.propertyName}
                  </Badge>
                )}
                {item.spaceStatus === "Deleted" && (
                  <Badge variant="secondary" className="text-[10px]">
                    Former
                  </Badge>
                )}
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {item.tenantName} • {item.type} • {item.monthsCount} month
                {item.monthsCount === 1 ? "" : "s"}
              </div>
            </div>
          </div>
        </TableCell>

        <TableCell>
          <ComponentStatusPill
            agg={item.rent}
            monthsCount={item.monthsCount}
            maskINR={maskINR}
          />
        </TableCell>

        <TableCell>
          <ComponentStatusPill
            agg={item.electricity}
            monthsCount={item.monthsCount}
            maskINR={maskINR}
          />
        </TableCell>

        <TableCell>
          <ComponentStatusPill
            agg={item.maintenance}
            monthsCount={item.monthsCount}
            maskINR={maskINR}
          />
        </TableCell>

        <TableCell className="text-right font-mono tabular-nums">
          <div
            className={`text-xs font-bold ${
              item.totalDue > 0 ? "text-tone-outstanding" : "text-tone-collected"
            }`}
          >
            {item.totalDue > 0
              ? `Due ${maskINR(item.totalDue)}`
              : "All Clear"}
          </div>
          <div className="text-[11px] text-muted-foreground">
            Paid {maskINR(item.totalPaid)}
          </div>
        </TableCell>

        <TableCell className="text-right">
          <StatusDotBadge status={item.overallStatus} />
        </TableCell>

        <TableCell
          className="text-right"
          onClick={(e) => e.stopPropagation()}
        >
          {item.totalDue > 0 && pendingMessage ? (
            <div className="inline-flex items-center gap-1">
              <WhatsAppActionButton
                phone={item.phone}
                contacts={item.whatsappContacts}
                contactFallbackName={item.tenantName}
                message={pendingMessage}
                recipientLabel={`#${item.shop} • ${item.businessName}`}
                variant="icon"
                tooltip="Send consolidated pending summary on WhatsApp"
                ariaLabel={`Send WhatsApp pending summary to #${item.shop}`}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title={
                  resolveSpaceWhatsAppContacts({
                    name: item.tenantName,
                    phone: item.phone,
                    whatsappContacts: item.whatsappContacts,
                  }).length > 0
                    ? "Copy consolidated pending payment summary"
                    : "Copy summary (add WhatsApp phone in Spaces for 1-click send)"
                }
                onClick={onCopyReminder}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <span className="inline-flex h-8 w-8 items-center justify-center text-tone-collected">
              <Check className="h-4 w-4" />
            </span>
          )}
        </TableCell>
      </TableRow>

      {isOpen && (
        <TableRow className="bg-muted/20 hover:bg-muted/20">
          <TableCell colSpan={7} className="p-3 pl-9">
            <div className="rounded-xl border border-border/70 bg-card overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Billing Month</TableHead>
                    <TableHead className="text-right">Sub-Meter</TableHead>
                    <TableHead className="text-center">Rent</TableHead>
                    <TableHead className="text-center">Electricity</TableHead>
                    <TableHead className="text-center">Maintenance</TableHead>
                    <TableHead className="text-right">Month Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {item.invoices.map((inv) => {
                    const elecAmount = getInvoiceElectricityAmount(inv);
                    const maintShare = getInvoiceMaintenanceShare(inv);
                    const monthStatus = getPaymentStatus(inv);
                    const isCarriedForward = Boolean(inv.carriedForwardToMonth);
                    const partialPaid = Math.max(0, inv.utilityPartialPaid ?? 0);
                    const remainingUtil = getInvoiceRemainingUtilityDue(inv);
                    const utilDone =
                      inv.totalDue === 0 ||
                      (inv.electricityPaid && inv.maintenancePaid);
                    return (
                      <TableRow key={inv.id}>
                        <TableCell className="font-medium text-xs">
                          <div>{formatMonthLabel(inv.billingMonth)}</div>
                          {isCarriedForward && (
                            <Badge
                              variant="outline"
                              className="mt-1 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px]"
                            >
                              Moved → {formatMonthLabel(inv.carriedForwardToMonth!)}
                            </Badge>
                          )}
                          {partialPaid > 0 && !utilDone && !isCarriedForward && (
                            <div className="text-[10px] font-normal text-primary mt-0.5">
                              Partial {maskINR(partialPaid)} • Bal {maskINR(remainingUtil)}
                            </div>
                          )}
                          {((inv.carryForwardAmount ?? 0) !== 0 ||
                            (inv.deductionTotal ?? 0) > 0) && (
                            <div className="text-[10px] font-normal text-muted-foreground mt-0.5">
                              {(inv.carryForwardAmount ?? 0) !== 0 && (
                                <span>
                                  {(inv.carryForwardAmount ?? 0) > 0 ? "+" : "-"}
                                  {maskINR(Math.abs(inv.carryForwardAmount ?? 0))} CF
                                </span>
                              )}
                              {(inv.carryForwardAmount ?? 0) !== 0 &&
                                (inv.deductionTotal ?? 0) > 0 &&
                                " • "}
                              {(inv.deductionTotal ?? 0) > 0 && (
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  -{maskINR(inv.deductionTotal ?? 0)} Ded
                                </span>
                              )}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums">
                          {inv.unitsConsumed} kWh
                        </TableCell>
                        {(
                          [
                            ["rentPaid", "Rent", inv.rentPaid, inv.rentAmount, inv.rentPaidAt, inv.rentPaymentMode],
                            ["electricityPaid", "Electricity", inv.electricityPaid, elecAmount, inv.electricityPaidAt, inv.electricityPaymentMode],
                            ["maintenancePaid", "Maintenance", inv.maintenancePaid, maintShare, inv.maintenancePaidAt, inv.maintenancePaymentMode],
                          ] as const
                        ).map(([field, label, active, amt, paidAt, mode]) => {
                          const busy = togglingKey === `${inv.id}-${field}`;
                          const lockedByCf =
                            field !== "rentPaid" && isCarriedForward;
                          const auditLabel = active
                            ? formatPaymentAuditLabel(paidAt, mode)
                            : null;
                          return (
                            <TableCell key={field} className="text-center">
                              <HoverTip
                                text={
                                  lockedByCf
                                    ? `Carried forward to ${formatMonthLabel(inv.carriedForwardToMonth!)}. Collect there instead.`
                                    : formatPaymentAuditTooltip(
                                        label,
                                        active,
                                        paidAt,
                                        mode
                                      )
                                }
                              >
                                <m.button
                                  type="button"
                                  whileTap={{ scale: 0.95 }}
                                  disabled={busy || lockedByCf}
                                  onClick={() =>
                                    void onTogglePayment(inv.id, field, !active)
                                  }
                                  className={`inline-flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors tabular-nums ${
                                    lockedByCf
                                      ? "opacity-60 cursor-not-allowed bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                      : active
                                        ? "cursor-pointer bg-tone-collected-accent/15 text-tone-collected border-tone-collected-accent/35"
                                        : "cursor-pointer bg-muted/50 text-muted-foreground border-border hover:text-foreground"
                                  }`}
                                >
                                  <span className="inline-flex items-center gap-1.5">
                                    {busy && (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    )}
                                    <span>{maskINR(amt)}</span>
                                    <span>
                                      • {lockedByCf ? "Moved" : active ? "Paid" : "Due"}
                                    </span>
                                  </span>
                                  {auditLabel && (
                                    <span className="text-[10px] font-normal opacity-80">
                                      {auditLabel}
                                    </span>
                                  )}
                                </m.button>
                              </HoverTip>
                            </TableCell>
                          );
                        })}
                        <TableCell className="text-right">
                          <StatusDotBadge status={monthStatus} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
