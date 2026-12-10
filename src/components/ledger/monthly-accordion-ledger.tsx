"use client";

import { useMemo, useState } from "react";
import { m } from "motion/react";
import {
  ArrowRightLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileDown,
  FileSpreadsheet,
  Files,
  Gauge,
  Grid3X3,
  IndianRupee,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  Pencil,
  Plus,
  ReceiptIndianRupee,
  Search,
  Share2,
  Table2,
  Trash2,
  Wallet,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
import { Label } from "@/components/ui/label";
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
import { WhatsAppActionButton } from "@/components/ui/whatsapp-action-button";
import {
  CollectionSummaryMatrix,
  StatusDotBadge,
} from "@/components/ledger/collection-summary-matrix";
import {
  downloadBulkMonthPdf,
  downloadSingleInvoicePdf,
  shareSingleInvoicePdf,
} from "@/components/pdf/pdf-export";
import {
  calculateDashboardMetrics,
  formatINR,
  formatMonthLabel,
  getInvoiceElectricityAmount,
  getInvoiceRemainingUtilityDue,
  getPaymentStatus,
} from "@/lib/billing-math";
import {
  buildTenantUtilityReminder,
  downloadMonthCsv,
  formatPaymentAuditLabel,
  formatPaymentAuditTooltip,
  resolveSpaceWhatsAppContacts,
} from "@/lib/export-utils";
import {
  PAYMENT_MODES,
  type CarryForwardEntry,
  type DeductionPreset,
  type Invoice,
  type InvoiceDeductionItem,
  type PaymentMode,
  type Space,
} from "@/types/billing";

export interface SingleInvoiceCorrectionPatch {
  prevReading: number;
  currReading: number;
  prevReadingOverridden: boolean;
  maintenance: number;
  carryForwardBreakdown: CarryForwardEntry[];
  deductions: InvoiceDeductionItem[];
}

interface MonthlyAccordionLedgerProps {
  propertyName: string;
  upiId?: string;
  upiPayeeName?: string;
  spaces?: Space[];
  propertyPresets?: DeductionPreset[];
  groupedMonths: Array<{ billingMonth: string; invoices: Invoice[] }>;
  onTogglePayment: (
    invoiceId: string,
    field: "rentPaid" | "electricityPaid" | "maintenancePaid",
    value: boolean,
    paymentMode?: PaymentMode
  ) => Promise<void>;
  onRecordUtilityPartialPaid?: (
    invoiceId: string,
    partialAmount: number,
    utilityTargetTotal: number,
    paymentMode?: PaymentMode
  ) => Promise<void>;
  onCorrectInvoice?: (
    invoice: Invoice,
    patch: SingleInvoiceCorrectionPatch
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
  propertyPresets = [],
  groupedMonths,
  onTogglePayment,
  onRecordUtilityPartialPaid,
  onCorrectInvoice,
  onVoidLatestMonth,
}: MonthlyAccordionLedgerProps) {
  const { toast } = useToast();
  const { maskINR } = usePrivacy();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("UPI");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [visibleMonthLimit, setVisibleMonthLimit] = useState(6);
  const [voidTarget, setVoidTarget] = useState<{
    billingMonth: string;
    invoices: Invoice[];
  } | null>(null);
  const [voiding, setVoiding] = useState(false);
  const [partialPayTarget, setPartialPayTarget] = useState<Invoice | null>(null);
  const [partialAmountInput, setPartialAmountInput] = useState("");
  const [savingPartial, setSavingPartial] = useState(false);
  const [editTarget, setEditTarget] = useState<Invoice | null>(null);
  const [editPrevReading, setEditPrevReading] = useState("0");
  const [editCurrReading, setEditCurrReading] = useState("0");
  const [editMaintenance, setEditMaintenance] = useState("0");
  const [editAutoCfEntries, setEditAutoCfEntries] = useState<
    CarryForwardEntry[]
  >([]);
  const [editManualCfAmount, setEditManualCfAmount] = useState("0");
  const [editManualCfNote, setEditManualCfNote] = useState("");
  const [editDeductions, setEditDeductions] = useState<InvoiceDeductionItem[]>(
    []
  );
  const [newDedLabel, setNewDedLabel] = useState("");
  const [newDedAmount, setNewDedAmount] = useState("");
  const [dedSeq, setDedSeq] = useState(1);
  const [savingEdit, setSavingEdit] = useState(false);

  const spaceById = useMemo(
    () => new Map(spaces.map((s) => [s.id, s])),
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

  async function handleSharePdf(inv: Invoice) {
    setBusyId(`share-${inv.id}`);
    try {
      const outcome = await shareSingleInvoicePdf(inv, propertyName, {
        upiId,
        upiPayeeName,
      });
      if (outcome === "shared") {
        toast(`Shared utility PDF for Space #${inv.shop}.`);
      } else if (outcome === "downloaded") {
        toast(
          `Direct file share unavailable on this browser — downloaded utility PDF for Space #${inv.shop}.`,
          "info"
        );
      }
    } catch {
      toast("Failed to share utility PDF.", "error");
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
    const text = buildTenantUtilityReminder(inv, propertyName, {
      upiId,
      upiPayeeName,
    });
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

  function openEditDialog(inv: Invoice) {
    const breakdown = inv.carryForwardBreakdown ?? [];
    const manualEntry = breakdown.find((c) => c.sourceInvoiceId === "manual");
    const autoEntries = breakdown.filter((c) => c.sourceInvoiceId !== "manual");
    const legacyCfFallback =
      breakdown.length === 0 && (inv.carryForwardAmount ?? 0) !== 0
        ? String(inv.carryForwardAmount ?? 0)
        : "0";

    setEditTarget(inv);
    setEditPrevReading(String(inv.prevReading));
    setEditCurrReading(String(inv.currReading));
    setEditMaintenance(String(inv.maintenance));
    setEditAutoCfEntries(autoEntries);
    setEditManualCfAmount(
      manualEntry ? String(manualEntry.amount) : legacyCfFallback
    );
    setEditManualCfNote(manualEntry?.description ?? "");
    setEditDeductions(inv.deductions ?? []);
    setNewDedLabel("");
    setNewDedAmount("");
  }

  function addCorrectionDeduction(
    label: string,
    amountRaw: number,
    kind: "recurring" | "one-time"
  ) {
    const trimmed = label.trim();
    const rounded = Math.round(amountRaw);
    if (!trimmed || !Number.isFinite(rounded) || rounded <= 0) {
      toast("Enter a deduction label and amount above ₹0.", "error");
      return;
    }
    const nextId = `corr-ded-${dedSeq}`;
    setDedSeq((s) => s + 1);
    setEditDeductions((prev) => [
      ...prev,
      { id: nextId, label: trimmed, amount: rounded, kind },
    ]);
    if (kind === "one-time") {
      setNewDedLabel("");
      setNewDedAmount("");
    }
  }

  async function confirmInvoiceCorrection() {
    if (!editTarget || !onCorrectInvoice) return;
    const prevNum = Number(editPrevReading);
    const currNum = Number(editCurrReading);
    const maintNum = Number(editMaintenance);
    const manualCfNum = Math.round(Number(editManualCfAmount) || 0);

    if (!Number.isFinite(prevNum) || prevNum < 0) {
      toast("Previous meter reading must be 0 or higher.", "error");
      return;
    }
    if (!Number.isFinite(currNum) || currNum < prevNum) {
      toast(
        "Current meter reading cannot be less than Previous reading.",
        "error"
      );
      return;
    }
    if (!Number.isFinite(maintNum) || maintNum < 0) {
      toast("Maintenance amount cannot be negative.", "error");
      return;
    }

    const nextBreakdown: CarryForwardEntry[] = [...editAutoCfEntries];
    if (manualCfNum !== 0) {
      nextBreakdown.push({
        sourceInvoiceId: "manual",
        billingMonth: "manual",
        amount: manualCfNum,
        description:
          editManualCfNote.trim() ||
          (manualCfNum < 0
            ? "Manual utility advance/credit"
            : "Manual previous balance adjustment"),
      });
    }

    setSavingEdit(true);
    try {
      await onCorrectInvoice(editTarget, {
        prevReading: prevNum,
        currReading: currNum,
        prevReadingOverridden:
          prevNum !== editTarget.prevReading
            ? true
            : Boolean(editTarget.prevReadingOverridden),
        maintenance: Math.round(maintNum),
        carryForwardBreakdown: nextBreakdown,
        deductions: editDeductions,
      });
      toast(
        `Updated #${editTarget.shop} (${formatMonthLabel(editTarget.billingMonth)}) utility bill while preserving existing payment statuses.`
      );
      setEditTarget(null);
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Failed to save bill correction.",
        "error"
      );
    } finally {
      setSavingEdit(false);
    }
  }

  function openPartialPayDialog(inv: Invoice) {
    setPartialPayTarget(inv);
    setPartialAmountInput(String(inv.utilityPartialPaid ?? 0));
  }

  async function confirmPartialPayment() {
    if (!partialPayTarget || !onRecordUtilityPartialPaid) return;
    const targetTotal = partialPayTarget.totalDue;
    const rawNum = Math.round(Number(partialAmountInput) || 0);
    const clamped = Math.max(0, Math.min(targetTotal, rawNum));
    setSavingPartial(true);
    try {
      await onRecordUtilityPartialPaid(
        partialPayTarget.id,
        clamped,
        targetTotal,
        paymentMode
      );
      toast(
        clamped >= targetTotal && targetTotal > 0
          ? `Marked full utility paid for #${partialPayTarget.shop}.`
          : clamped > 0
            ? `Recorded ${formatINR(clamped)} partial utility payment for #${partialPayTarget.shop}.`
            : `Cleared partial utility payment for #${partialPayTarget.shop}.`
      );
      setPartialPayTarget(null);
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Failed to save partial payment.",
        "error"
      );
    } finally {
      setSavingPartial(false);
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

  const hasActiveFilter = Boolean(normalizedQuery) || statusFilter !== "all";
  const monthEntriesWithFiltered = groupedMonths
    .map((entry, idx) => ({
      ...entry,
      isLatest: idx === 0,
      filteredInvoices: filterInvoices(entry.billingMonth, entry.invoices),
    }))
    .filter((entry) => !hasActiveFilter || entry.filteredInvoices.length > 0);
  const displayedMonths = hasActiveFilter
    ? monthEntriesWithFiltered
    : monthEntriesWithFiltered.slice(0, visibleMonthLimit);
  const remainingMonthsCount = hasActiveFilter
    ? 0
    : Math.max(0, monthEntriesWithFiltered.length - displayedMonths.length);

  return (
    <>
      <div className="cb-pane flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-[22px] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--cb-faint)]" />
            <Input
              type="text"
              placeholder="Search tenant, space, month..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8.5 pr-8 h-8.5 rounded-full text-xs bg-[var(--cb-glass-2)]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--cb-faint)] hover:text-[var(--cb-text)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex flex-wrap rounded-full bg-[var(--cb-well)] p-[3px] text-xs">
            {(
              [
                { id: "all", label: "All", Icon: Layers },
                { id: "pending", label: "Pending Dues", Icon: Clock },
                { id: "cleared", label: "Fully Cleared", Icon: CheckCircle2 },
              ] as const
            ).map((item) => {
              const selected = statusFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-semibold transition-colors duration-200 cursor-pointer ${
                    selected
                      ? "text-[var(--cb-text)]"
                      : "text-[var(--cb-muted)] hover:text-[var(--cb-text)]"
                  }`}
                >
                  {selected && (
                    <m.span
                      layoutId="ledger-status-pill"
                      transition={SPRING_PILL}
                      className="absolute inset-0 rounded-full bg-[var(--cb-glass-3)] dark:bg-white/15 shadow-xs"
                    />
                  )}
                  <item.Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
                <SelectTrigger
                  aria-label="Default payment mode"
                  className="h-8.5 w-28 text-xs"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Wallet className="h-3.5 w-3.5 text-[var(--cb-primary)] shrink-0" />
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

          <div className="grid grid-cols-3 sm:inline-flex shrink-0 rounded-full bg-[var(--cb-well)] p-[3px] text-xs">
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
                  className={`relative inline-flex w-full sm:w-auto items-center justify-center gap-1.5 px-3 py-1.5 rounded-full font-semibold cursor-pointer transition-colors duration-200 whitespace-nowrap ${
                    selected
                      ? "text-[var(--cb-text)]"
                      : "text-[var(--cb-muted)] hover:text-[var(--cb-text)]"
                  }`}
                >
                  {selected && (
                    <m.span
                      layoutId="ledger-view-pill"
                      transition={SPRING_PILL}
                      className="absolute inset-0 rounded-full bg-[var(--cb-glass-3)] dark:bg-white/15 shadow-xs"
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

      {monthEntriesWithFiltered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center space-y-3">
            <p className="text-sm font-medium text-foreground">
              No bills match your current search or payment filter.
            </p>
            <p className="text-xs text-muted-foreground">
              Try clearing the search text or switching back to &ldquo;All&rdquo;.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
              }}
            >
              Reset Filters
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Accordion
          key={`${propertyName}-${latestMonth}`}
          defaultValue={[latestMonth]}
          className="space-y-4"
        >
          {displayedMonths.map(
            ({ billingMonth, invoices, filteredInvoices, isLatest }) => {
              const metrics = calculateDashboardMetrics(invoices);
              const sample = invoices[0];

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
              className="cb-pane rounded-[22px] border-0 px-0 overflow-hidden"
            >
              <AccordionTrigger className="hover:no-underline px-4 sm:px-6 py-4">
                <div className="flex flex-1 flex-wrap items-center justify-between gap-3 pr-3 text-left">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold tracking-tight">
                      {formatMonthLabel(billingMonth)}
                    </span>
                    <Badge variant="outline" className="font-mono text-[11px] rounded-full">
                      {billingMonth}
                    </Badge>
                    {isLatest ? (
                      <Badge className="rounded-full bg-[var(--cb-pill)] text-[var(--cb-on-pill)] hover:bg-[var(--cb-pill)]">
                        Latest
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="gap-1 rounded-full text-[var(--cb-muted)]">
                        <Lock className="h-3 w-3" />
                        Locked
                      </Badge>
                    )}

                    <div className="hidden lg:inline-flex items-center gap-1.5 text-[11px] text-[var(--cb-muted)] ml-1">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--cb-well)] font-medium">
                        <IndianRupee className="h-3 w-3 opacity-75" aria-hidden="true" />
                        Rent {rentPaidCount}/{invoices.length}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--cb-well)] font-medium">
                        <Zap className="h-3 w-3 opacity-75" aria-hidden="true" />
                        Elec {elecPaidCount}/{invoices.length}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--cb-well)] font-medium">
                        <Wrench className="h-3 w-3 opacity-75" aria-hidden="true" />
                        Maint {maintPaidCount}/{invoices.length}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
                    <div className="hidden sm:flex items-center gap-2">
                      <div className="h-2 w-16 rounded-full bg-[var(--cb-well)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--cb-up)] transition-all duration-300"
                          style={{ width: `${monthPct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] text-[var(--cb-muted)] font-semibold">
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

              <AccordionContent className="space-y-4 px-4 sm:px-6 pt-2 pb-6">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-3.5">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <ReceiptIndianRupee className="h-3.5 w-3.5 text-[var(--cb-primary)]" aria-hidden="true" />
                      Master Bill:{" "}
                      <strong className="text-foreground">
                        {maskINR(sample?.masterTotal ?? 0)}
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <IndianRupee className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                      Fixed:{" "}
                      <strong className="text-foreground">
                        {maskINR(sample?.masterFixed ?? 0)}
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Zap className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                      Rate:{" "}
                      <strong className="text-foreground">
                        {maskINR(sample?.perUnitRate ?? 0, 2)}/kWh
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Gauge className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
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
                  <div className="rounded-xl border border-dashed py-8 text-center text-xs text-muted-foreground space-y-2">
                    <div>No spaces match the selected filter for this month.</div>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        setSearchQuery("");
                        setStatusFilter("all");
                      }}
                    >
                      Reset Filters
                    </Button>
                  </div>
                ) : viewMode === "matrix" ? (
                  <CollectionSummaryMatrix
                    invoices={filteredInvoices}
                    togglingKey={togglingKey}
                    onTogglePayment={handleToggle}
                  />
                ) : viewMode === "table" ? (
                  <div className="cb-pane rounded-[22px] overflow-x-auto">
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
                          const space = spaceById.get(inv.spaceId);
                          const isCarriedForward = Boolean(inv.carriedForwardToMonth);
                          const partialPaid = Math.max(0, inv.utilityPartialPaid ?? 0);
                          const remainingUtil = getInvoiceRemainingUtilityDue(inv);
                          const utilityDone =
                            inv.totalDue === 0 ||
                            (inv.electricityPaid && inv.maintenancePaid);
                          const waMessage = buildTenantUtilityReminder(
                            inv,
                            propertyName,
                            { upiId, upiPayeeName }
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
                                {isCarriedForward && (
                                  <Badge
                                    variant="outline"
                                    className="mt-1 border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px]"
                                  >
                                    <ArrowRightLeft className="mr-1 h-2.5 w-2.5" />
                                    Moved → {formatMonthLabel(inv.carriedForwardToMonth!)}
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell className="text-right font-mono text-xs tabular-nums">
                                {inv.unitsConsumed} kWh
                              </TableCell>
                              <TableCell className="text-right font-mono font-semibold tabular-nums">
                                <div>{maskINR(inv.totalDue)}</div>
                                {partialPaid > 0 && !utilityDone && !isCarriedForward && (
                                  <div className="text-[10px] font-normal text-primary">
                                    Paid {maskINR(partialPaid)} • Bal {maskINR(remainingUtil)}
                                  </div>
                                )}
                                {((inv.carryForwardAmount ?? 0) !== 0 ||
                                  (inv.deductionTotal ?? 0) > 0) && (
                                  <div className="text-[10px] font-normal text-muted-foreground">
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
                                      <span>-{maskINR(inv.deductionTotal ?? 0)} Ded</span>
                                    )}
                                  </div>
                                )}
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
                              ).map(([field, label, active, paidAt, mode]) => {
                                const lockedByCf =
                                  field !== "rentPaid" && isCarriedForward;
                                return (
                                  <TableCell key={field} className="text-center">
                                    <HoverTip
                                      text={
                                        lockedByCf
                                          ? `Balance carried forward to ${formatMonthLabel(inv.carriedForwardToMonth!)}. Collect there instead.`
                                          : formatPaymentAuditTooltip(
                                              label,
                                              active,
                                              paidAt,
                                              mode
                                            )
                                      }
                                    >
                                      <button
                                        type="button"
                                        disabled={
                                          lockedByCf ||
                                          togglingKey === `${inv.id}-${field}`
                                        }
                                        onClick={() =>
                                          handleToggle(inv.id, field, !active)
                                        }
                                        className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                                          lockedByCf
                                            ? "opacity-60 cursor-not-allowed bg-[var(--cb-warn-soft)] text-[var(--cb-warn)] border-[color-mix(in_srgb,var(--cb-warn)_30%,transparent)]"
                                            : active
                                              ? "cursor-pointer bg-[var(--cb-up-soft)] text-[var(--cb-up)] border-[color-mix(in_srgb,var(--cb-up)_30%,transparent)]"
                                              : "cursor-pointer bg-[var(--cb-well)] text-[var(--cb-muted)] border-[var(--cb-line)] hover:text-[var(--cb-text)]"
                                        }`}
                                      >
                                        {lockedByCf
                                          ? "Moved"
                                          : active
                                            ? "Paid"
                                            : "Due"}
                                      </button>
                                    </HoverTip>
                                  </TableCell>
                                );
                              })}
                              <TableCell className="text-right">
                                <StatusDotBadge status={status} />
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex items-center gap-1">
                                  {onCorrectInvoice && isLatest && !isCarriedForward && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      title="Edit / correct utility readings, carry forward, or deductions"
                                      onClick={() => openEditDialog(inv)}
                                    >
                                      <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                                    </Button>
                                  )}
                                  {onRecordUtilityPartialPaid &&
                                    !isCarriedForward &&
                                    !utilityDone &&
                                    inv.totalDue > 0 && (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        title="Record partial utility payment"
                                        onClick={() => openPartialPayDialog(inv)}
                                      >
                                        <Wallet className="h-3.5 w-3.5 text-primary" />
                                      </Button>
                                    )}
                                  <WhatsAppActionButton
                                    phone={space?.phone}
                                    contacts={space?.whatsappContacts}
                                    contactFallbackName={space?.name ?? inv.tenantName}
                                    message={waMessage}
                                    recipientLabel={`#${inv.shop} • ${inv.businessName}`}
                                    variant="icon"
                                    tooltip="Send utility bill directly on WhatsApp"
                                    ariaLabel={`Send WhatsApp reminder to #${inv.shop}`}
                                  />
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
                                    aria-label={`Download Utility PDF for #${inv.shop}`}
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
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Share Utility PDF for #${inv.shop}`}
                                    title="Share Utility PDF (mobile share sheet)"
                                    disabled={busyId === `share-${inv.id}`}
                                    onClick={() => handleSharePdf(inv)}
                                  >
                                    {busyId === `share-${inv.id}` ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Share2 className="h-3.5 w-3.5" />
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
                      const isCarriedForward = Boolean(inv.carriedForwardToMonth);
                      const partialPaid = Math.max(0, inv.utilityPartialPaid ?? 0);
                      const remainingUtil = getInvoiceRemainingUtilityDue(inv);
                      const utilityPaid =
                        inv.totalDue === 0 ||
                        (inv.electricityPaid && inv.maintenancePaid);
                      const cfAmt = inv.carryForwardAmount ?? 0;
                      const dedAmt = inv.deductionTotal ?? 0;
                      const excessCredit = inv.excessCreditGenerated ?? 0;
                      const space = spaceById.get(inv.spaceId);
                      const hasWaRecipient =
                        resolveSpaceWhatsAppContacts({
                          name: space?.name ?? inv.tenantName,
                          phone: space?.phone,
                          whatsappContacts: space?.whatsappContacts,
                        }).length > 0;
                      const waMessage = buildTenantUtilityReminder(
                        inv,
                        propertyName,
                        { upiId, upiPayeeName }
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
                          className="flex flex-col justify-between hover:border-[var(--cb-primary)]/35 hover:shadow-[var(--cb-shadow-lift)] hover:-translate-y-0.5"
                        >
                          <CardHeader className="pb-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="px-2 py-0.5 rounded-full bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)] text-[10px] font-bold font-mono shrink-0">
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
                              <div className="flex items-center justify-between text-xs pb-2.5 border-b border-[var(--cb-line)]">
                                <span className="text-muted-foreground">
                                  Sub-meter ({inv.unitsConsumed} kWh)
                                </span>
                                <span className="font-mono font-semibold tabular-nums">
                                  {inv.prevReading} → {inv.currReading}
                                </span>
                              </div>

                              {/* Clean Amount Tiles (Rent only highlights emerald when PAID) */}
                              <div className="grid grid-cols-2 gap-2.5">
                                <div className="rounded-[16px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-3">
                                  <div className="flex items-center justify-between">
                                    <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                                      <Zap className="h-3 w-3 text-[var(--cb-primary)] shrink-0" aria-hidden="true" />
                                      Utility (PDF)
                                    </span>
                                    <span
                                      className={`text-[10px] font-semibold ${
                                        isCarriedForward
                                          ? "text-amber-600 dark:text-amber-400"
                                          : utilityPaid
                                            ? "text-tone-collected"
                                            : partialPaid > 0
                                              ? "text-primary"
                                              : "text-muted-foreground"
                                      }`}
                                    >
                                      {isCarriedForward
                                        ? "Moved"
                                        : utilityPaid
                                          ? "Paid"
                                          : partialPaid > 0
                                            ? "Partial"
                                            : "Due"}
                                    </span>
                                  </div>
                                  <div className="text-base font-bold tabular-nums mt-0.5">
                                    {maskINR(inv.totalDue)}
                                  </div>
                                  <div className="text-[10px] text-muted-foreground tabular-nums">
                                    Elec {maskINR(electricAmount)} + Maint{" "}
                                    {maskINR(inv.maintenance)}
                                  </div>
                                  {partialPaid > 0 && !utilityPaid && !isCarriedForward && (
                                    <div className="text-[10px] font-medium text-primary tabular-nums mt-0.5">
                                      Paid {maskINR(partialPaid)} • Bal {maskINR(remainingUtil)}
                                    </div>
                                  )}
                                </div>

                                <div
                                  className={`rounded-[16px] border p-3 transition-colors ${
                                    inv.rentPaid
                                      ? "border-[color-mix(in_srgb,var(--cb-up)_28%,transparent)] bg-[var(--cb-up-soft)]"
                                      : "border-[var(--cb-line)] bg-[var(--cb-surface-2)]"
                                  }`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span
                                      className={`inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-semibold ${
                                        inv.rentPaid
                                          ? "text-tone-collected"
                                          : "text-muted-foreground"
                                      }`}
                                    >
                                      <Lock className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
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

                              {(cfAmt !== 0 ||
                                dedAmt > 0 ||
                                excessCredit > 0 ||
                                isCarriedForward) && (
                                <div className="flex flex-wrap gap-1.5 text-[10px]">
                                  {cfAmt !== 0 && (
                                    <Badge
                                      variant="outline"
                                      className={
                                        cfAmt > 0
                                          ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-mono"
                                          : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono"
                                      }
                                    >
                                      {cfAmt > 0 ? "+" : "-"}
                                      {maskINR(Math.abs(cfAmt))} Prev Bal
                                    </Badge>
                                  )}
                                  {dedAmt > 0 && (
                                    <Badge
                                      variant="outline"
                                      className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono"
                                    >
                                      -{maskINR(dedAmt)} Deducted
                                    </Badge>
                                  )}
                                  {excessCredit > 0 && (
                                    <Badge
                                      variant="outline"
                                      className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono"
                                    >
                                      +{maskINR(excessCredit)} Credit Next Mo
                                    </Badge>
                                  )}
                                  {isCarriedForward && (
                                    <Badge
                                      variant="outline"
                                      className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                    >
                                      <ArrowRightLeft className="mr-1 h-2.5 w-2.5" />
                                      Carried → {formatMonthLabel(inv.carriedForwardToMonth!)}
                                    </Badge>
                                  )}
                                </div>
                              )}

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
                                  const lockedByCf =
                                    field !== "rentPaid" && isCarriedForward;
                                  return (
                                    <HoverTip
                                      key={field}
                                      className="w-full"
                                      text={
                                        lockedByCf
                                          ? `Balance carried forward to ${formatMonthLabel(inv.carriedForwardToMonth!)}. Collect in that month instead.`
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
                                        disabled={isBusy || lockedByCf}
                                        onClick={() =>
                                          handleToggle(inv.id, field, !active)
                                        }
                                        className={`w-full inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-full text-[11px] font-semibold border transition-colors ${
                                          lockedByCf
                                            ? "opacity-60 cursor-not-allowed bg-[var(--cb-warn-soft)] text-[var(--cb-warn)] border-[color-mix(in_srgb,var(--cb-warn)_30%,transparent)]"
                                            : active
                                              ? "cursor-pointer bg-[var(--cb-up-soft)] text-[var(--cb-up)] border-[color-mix(in_srgb,var(--cb-up)_30%,transparent)]"
                                              : "cursor-pointer bg-[var(--cb-glass-2)] text-[var(--cb-muted)] border-[var(--cb-line)] hover:text-[var(--cb-text)] hover:bg-[var(--cb-glass-3)]"
                                        }`}
                                      >
                                        {isBusy ? (
                                          <Loader2 className="h-3 w-3 animate-spin" />
                                        ) : (
                                          active && !lockedByCf && <Check className="h-3 w-3" />
                                        )}
                                        {lockedByCf ? "Moved" : label}
                                      </m.button>
                                    </HoverTip>
                                  );
                                })}
                              </div>

                              {onRecordUtilityPartialPaid &&
                                !isCarriedForward &&
                                !utilityPaid &&
                                inv.totalDue > 0 && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="xs"
                                    className="w-full h-7 text-[11px] border-dashed"
                                    onClick={() => openPartialPayDialog(inv)}
                                  >
                                    <Wallet className="mr-1.5 h-3 w-3 text-primary" />
                                    {partialPaid > 0
                                      ? `Partial Paid: ${maskINR(partialPaid)} • Edit`
                                      : "Record Partial Utility Payment"}
                                  </Button>
                                )}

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

                            <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-border/60">
                              {onCorrectInvoice && isLatest && !isCarriedForward && (
                                <HoverTip text="Correct readings, maintenance, carry forward, or deductions without voiding the month">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    aria-label={`Correct bill for #${inv.shop}`}
                                    onClick={() => openEditDialog(inv)}
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </Button>
                                </HoverTip>
                              )}
                              <WhatsAppActionButton
                                phone={space?.phone}
                                contacts={space?.whatsappContacts}
                                contactFallbackName={space?.name ?? inv.tenantName}
                                message={waMessage}
                                recipientLabel={`#${inv.shop} • ${inv.businessName}`}
                                variant="pill"
                                tooltip="Send pre-filled utility bill on WhatsApp"
                              />
                              <HoverTip
                                className="flex-1 min-w-[92px]"
                                text={
                                  hasWaRecipient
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
                                  {hasWaRecipient ? "Copy" : "Copy Reminder"}
                                </Button>
                              </HoverTip>
                              <Button
                                type="button"
                                variant="default"
                                size="sm"
                                className="flex-1 min-w-[112px]"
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
                              <HoverTip text="Share Utility PDF directly to WhatsApp or Files">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  aria-label={`Share Utility PDF for #${inv.shop}`}
                                  disabled={busyId === `share-${inv.id}`}
                                  onClick={() => handleSharePdf(inv)}
                                >
                                  {busyId === `share-${inv.id}` ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Share2 className="h-3.5 w-3.5" />
                                  )}
                                </Button>
                              </HoverTip>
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
      )}

      {remainingMonthsCount > 0 && (
        <div className="cb-pane flex flex-wrap items-center justify-between gap-3 rounded-[22px] px-4 py-3 text-xs">
          <span className="text-muted-foreground">
            Showing latest <strong>{displayedMonths.length}</strong> of{" "}
            <strong>{monthEntriesWithFiltered.length}</strong> billing cycles
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setVisibleMonthLimit((n) => n + 6)}
            >
              Load earlier months (+{Math.min(6, remainingMonthsCount)})
            </Button>
            {remainingMonthsCount > 6 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setVisibleMonthLimit(monthEntriesWithFiltered.length)
                }
              >
                Show all ({monthEntriesWithFiltered.length})
              </Button>
            )}
          </div>
        </div>
      )}

      <Dialog
        open={Boolean(partialPayTarget)}
        onOpenChange={(open) => {
          if (!open && !savingPartial) setPartialPayTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden">
          <DialogHeader className="border-b border-[var(--cb-line)] pb-3.5 shrink-0">
            <div className="flex items-start gap-3 pr-8">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <DialogTitle>Record Partial Utility Payment</DialogTitle>
                <DialogDescription className="mt-0.5">
                  {partialPayTarget
                    ? `#${partialPayTarget.shop} • ${partialPayTarget.businessName} (${formatMonthLabel(partialPayTarget.billingMonth)})`
                    : ""}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {partialPayTarget && (
            <div className="space-y-3 overflow-y-auto min-h-0 py-1 text-sm">
              <div className="rounded-[16px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-xs text-muted-foreground">
                    Net Utility Total Due
                  </div>
                  <div className="font-mono font-bold text-base">
                    {formatINR(partialPayTarget.totalDue)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-muted-foreground">Payment Mode</div>
                  <Badge variant="outline" className="mt-0.5">
                    {paymentMode}
                  </Badge>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="partial-utility-amt">
                  Utility Received So Far (₹)
                </Label>
                <Input
                  id="partial-utility-amt"
                  type="number"
                  min={0}
                  max={partialPayTarget.totalDue}
                  step="1"
                  className="font-mono"
                  value={partialAmountInput}
                  onChange={(e) => setPartialAmountInput(e.target.value)}
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => setPartialAmountInput("0")}
                  >
                    Reset (₹0)
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      setPartialAmountInput(
                        String(Math.round(partialPayTarget.totalDue / 2))
                      )
                    }
                  >
                    50% ({formatINR(Math.round(partialPayTarget.totalDue / 2))})
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      setPartialAmountInput(String(partialPayTarget.totalDue))
                    }
                  >
                    Full ({formatINR(partialPayTarget.totalDue)})
                  </Button>
                </div>
              </div>

              <div className="rounded-[16px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Remaining Utility Balance:</span>
                  <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                    {formatINR(
                      Math.max(
                        0,
                        partialPayTarget.totalDue -
                          Math.max(0, Math.round(Number(partialAmountInput) || 0))
                      )
                    )}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Unpaid balance automatically carries forward to next month&apos;s utility bill when generated. Entering the full amount marks Electricity &amp; Maintenance Paid.
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={savingPartial}
              onClick={() => setPartialPayTarget(null)}
            >
              <X className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Cancel
            </Button>
            <Button
              type="button"
              disabled={savingPartial}
              onClick={confirmPartialPayment}
            >
              {savingPartial ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
              )}
              Save Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(voidTarget)}
        onOpenChange={(open) => {
          if (!open && !voiding) setVoidTarget(null);
        }}
        tone="down"
        title={`Void ${voidTarget ? formatMonthLabel(voidTarget.billingMonth) : ""}?`}
        description={
          <>
            Permanently deletes all <strong>{voidTarget?.invoices.length ?? 0}</strong> invoices for{" "}
            <strong>{voidTarget?.billingMonth}</strong> and rolls each space&apos;s meter back to its previous reading.
          </>
        }
        cancelLabel="No, Keep"
        confirmLabel="Void Month"
        loading={voiding}
        onConfirm={confirmVoid}
      />

      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open && !savingEdit) setEditTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-lg max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden">
          <DialogHeader className="border-b border-[var(--cb-line)] pb-3.5 shrink-0">
            <div className="flex items-start gap-3 pr-8">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
                <Pencil className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <DialogTitle>Correct Utility Invoice</DialogTitle>
                <DialogDescription className="mt-0.5">
                  {editTarget
                    ? `#${editTarget.shop} • ${editTarget.businessName} (${formatMonthLabel(editTarget.billingMonth)}) — existing Paid timestamps stay intact.`
                    : ""}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {editTarget &&
            (() => {
              const prevNum = Math.max(0, Number(editPrevReading) || 0);
              const currRaw = Number(editCurrReading);
              const currValid = Number.isFinite(currRaw) && currRaw >= prevNum;
              const units = currValid ? currRaw - prevNum : 0;
              const unitCost = Math.round(units * editTarget.perUnitRate);
              const maintNum = Math.max(
                0,
                Math.round(Number(editMaintenance) || 0)
              );
              const baseUtil = Math.round(
                unitCost + editTarget.fixedCost + maintNum
              );
              const autoCf = editAutoCfEntries.reduce(
                (s, c) => s + c.amount,
                0
              );
              const manualCf = Number.isFinite(Number(editManualCfAmount))
                ? Math.round(Number(editManualCfAmount))
                : 0;
              const dedTotal = editDeductions.reduce(
                (s, d) => s + Math.max(0, Math.round(d.amount)),
                0
              );
              const netBefore = baseUtil + autoCf + manualCf - dedTotal;
              const nextTotalDue = Math.max(0, netBefore);
              const nextExcessCredit = netBefore < 0 ? Math.abs(netBefore) : 0;

              return (
                <div className="min-h-0 flex-1 overflow-y-auto space-y-4 py-1 pr-1">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="corr-prev-reading">
                        Prev Reading (kWh)
                      </Label>
                      <Input
                        id="corr-prev-reading"
                        type="number"
                        min={0}
                        step="1"
                        className="font-mono"
                        value={editPrevReading}
                        onChange={(e) => setEditPrevReading(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="corr-curr-reading">
                        Curr Reading (kWh)
                      </Label>
                      <Input
                        id="corr-curr-reading"
                        type="number"
                        min={prevNum}
                        step="1"
                        className="font-mono"
                        value={editCurrReading}
                        onChange={(e) => setEditCurrReading(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="corr-maint">Maintenance (₹)</Label>
                      <Input
                        id="corr-maint"
                        type="number"
                        min={0}
                        step="1"
                        className="font-mono"
                        value={editMaintenance}
                        onChange={(e) => setEditMaintenance(e.target.value)}
                      />
                    </div>
                  </div>

                  {!currValid && (
                    <p className="text-xs text-destructive">
                      Current reading must be at least equal to previous reading.
                    </p>
                  )}

                  {editAutoCfEntries.length > 0 && (
                    <div className="rounded-[16px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-3 space-y-2 text-xs">
                      <div className="font-semibold text-muted-foreground">
                        Auto-Linked Prior Carry Forwards
                      </div>
                      <div className="space-y-1.5">
                        {editAutoCfEntries.map((entry) => (
                          <div
                            key={entry.sourceInvoiceId}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background px-2.5 py-1.5"
                          >
                            <div className="min-w-0 truncate">
                              <span className="font-medium">
                                {formatMonthLabel(entry.billingMonth)}
                              </span>
                              {entry.description && (
                                <span className="text-muted-foreground ml-1.5">
                                  ({entry.description})
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`font-mono font-semibold ${entry.amount < 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}
                              >
                                {entry.amount < 0 ? "-" : "+"}
                                {formatINR(Math.abs(entry.amount))}
                              </span>
                              <button
                                type="button"
                                className="text-muted-foreground hover:text-destructive cursor-pointer"
                                title="Detach carry forward from this invoice"
                                onClick={() =>
                                  setEditAutoCfEntries((prev) =>
                                    prev.filter(
                                      (item) =>
                                        item.sourceInvoiceId !==
                                        entry.sourceInvoiceId
                                    )
                                  )
                                }
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="rounded-[16px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-3 space-y-2">
                    <div className="text-xs font-semibold text-muted-foreground">
                      Manual Carry Forward / Credit Adjustment (₹)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Input
                        aria-label="Manual carry forward amount"
                        type="number"
                        step="1"
                        className="font-mono h-8 text-xs bg-background"
                        placeholder="e.g. 500 or -300"
                        value={editManualCfAmount}
                        onChange={(e) => setEditManualCfAmount(e.target.value)}
                      />
                      <Input
                        aria-label="Manual carry forward note"
                        className="h-8 text-xs bg-background"
                        placeholder="Note (e.g. Opening balance)"
                        value={editManualCfNote}
                        onChange={(e) => setEditManualCfNote(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="rounded-[16px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-3 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-muted-foreground">
                        Utility Deductions
                      </span>
                      <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        -{formatINR(dedTotal)}
                      </span>
                    </div>

                    {propertyPresets.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {propertyPresets.map((preset) => (
                          <Button
                            key={preset.id}
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() =>
                              addCorrectionDeduction(
                                preset.label,
                                preset.amount,
                                "one-time"
                              )
                            }
                          >
                            <Plus className="mr-1 h-3 w-3" />
                            {preset.label} ({formatINR(preset.amount)})
                          </Button>
                        ))}
                      </div>
                    )}

                    {editDeductions.length > 0 && (
                      <div className="space-y-1.5">
                        {editDeductions.map((d) => (
                          <div
                            key={d.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs"
                          >
                            <div className="min-w-0 truncate">
                              <span className="font-medium">{d.label}</span>
                              <span className="ml-1.5 text-[10px] text-muted-foreground">
                                ({d.kind === "recurring" ? "Recurring" : "One-Time"})
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                -{formatINR(d.amount)}
                              </span>
                              <button
                                type="button"
                                className="text-muted-foreground hover:text-destructive cursor-pointer"
                                title="Remove deduction"
                                onClick={() =>
                                  setEditDeductions((prev) =>
                                    prev.filter((item) => item.id !== d.id)
                                  )
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-12 gap-2">
                      <Input
                        className="col-span-7 h-8 text-xs bg-background"
                        placeholder="Reason (e.g. Cash cleaning)"
                        value={newDedLabel}
                        onChange={(e) => setNewDedLabel(e.target.value)}
                      />
                      <Input
                        type="number"
                        min={1}
                        step="1"
                        className="col-span-3 h-8 font-mono text-xs bg-background"
                        placeholder="₹"
                        value={newDedAmount}
                        onChange={(e) => setNewDedAmount(e.target.value)}
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="col-span-2 h-8 text-xs"
                        onClick={() =>
                          addCorrectionDeduction(
                            newDedLabel,
                            Number(newDedAmount),
                            "one-time"
                          )
                        }
                      >
                        Add
                      </Button>
                    </div>
                  </div>

                  <div className="rounded-[16px] border border-[var(--cb-primary)]/25 bg-[var(--cb-primary-soft)]/50 p-3.5 space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Units ({units} kWh × {formatINR(editTarget.perUnitRate, 2)}):
                      </span>
                      <span className="font-mono">{formatINR(unitCost)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Fixed Share + Maint:
                      </span>
                      <span className="font-mono">
                        {formatINR(editTarget.fixedCost + maintNum)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        Net Carry Forward − Deductions:
                      </span>
                      <span className="font-mono">
                        {autoCf + manualCf - dedTotal >= 0 ? "+" : "-"}
                        {formatINR(Math.abs(autoCf + manualCf - dedTotal))}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-primary/20 pt-1.5 text-sm font-bold">
                      <span>Updated Utility Due:</span>
                      <span className="font-mono text-primary">
                        {formatINR(nextTotalDue)}
                      </span>
                    </div>
                    {nextExcessCredit > 0 && (
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                        Excess credit of {formatINR(nextExcessCredit)} will carry
                        forward next month.
                      </p>
                    )}
                  </div>
                </div>
              );
            })()}
          <DialogFooter className="shrink-0">
            <Button
              type="button"
              variant="outline"
              disabled={savingEdit}
              onClick={() => setEditTarget(null)}
            >
              <X className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Cancel
            </Button>
            <Button
              type="button"
              disabled={savingEdit}
              onClick={() => void confirmInvoiceCorrection()}
            >
              {savingEdit ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
              )}
              Save Correction
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
