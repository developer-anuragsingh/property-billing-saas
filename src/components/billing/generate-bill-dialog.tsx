"use client";

import { Fragment, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Lock,
  Plus,
  ReceiptIndianRupee,
  SlidersHorizontal,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import { InfoHint } from "@/components/ui/tooltip";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  STANDARD_MAINTENANCE_FEE,
  calculateMonthlyBilling,
  computeCarryForwardForSpace,
  formatINR,
  formatMonthLabel,
  validateMonthlyBillingDraft,
} from "@/lib/billing-math";
import type {
  CarryForwardEntry,
  DeductionPreset,
  Invoice,
  InvoiceDeductionItem,
  MeterReadingDraft,
  MonthlyBillingCalculation,
  Space,
} from "@/types/billing";

interface GenerateBillDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  propertyName: string;
  defaultMaintenanceFee?: number;
  activeSpaces: Space[];
  existingMonths: string[];
  priorInvoices?: Invoice[];
  propertyPresets?: DeductionPreset[];
  onGenerate: (calculation: MonthlyBillingCalculation) => Promise<void>;
}

interface ManualCfDraft {
  type: "arrears" | "credit";
  amount: string;
  description: string;
}

interface OneTimeFormDraft {
  label: string;
  amount: string;
}

function getDefaultNextMonth(existingMonths: string[]): string {
  const latest = existingMonths.toSorted().at(-1);
  if (latest && /^\d{4}-\d{2}$/.test(latest)) {
    const [y, m] = latest.split("-").map(Number);
    const nextDate = new Date(Date.UTC(y, m, 1));
    const nextY = nextDate.getUTCFullYear();
    const nextM = String(nextDate.getUTCMonth() + 1).padStart(2, "0");
    return `${nextY}-${nextM}`;
  }
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function GenerateBillDialog({
  open,
  onOpenChange,
  propertyName,
  defaultMaintenanceFee = STANDARD_MAINTENANCE_FEE,
  activeSpaces,
  existingMonths,
  priorInvoices = [],
  propertyPresets = [],
  onGenerate,
}: GenerateBillDialogProps) {
  const [billingMonth, setBillingMonth] = useState(() =>
    getDefaultNextMonth(existingMonths)
  );
  const [masterTotal, setMasterTotal] = useState("");
  const [masterFixed, setMasterFixed] = useState("");
  const [maintenanceFeeInput, setMaintenanceFeeInput] = useState(() =>
    String(defaultMaintenanceFee)
  );
  const [readings, setReadings] = useState<Record<string, MeterReadingDraft>>(() => {
    const init: Record<string, MeterReadingDraft> = {};
    for (const s of activeSpaces) {
      init[s.id] = {
        spaceId: s.id,
        prevReading: s.lastReading,
        currReading: s.lastReading,
        prevReadingOverridden: false,
      };
    }
    return init;
  });

  // Layer 1/Auto: carry-forward entries detected from prior unpaid / excess-credit invoices
  const autoCarryForwardBySpace = useMemo(() => {
    const map: Record<string, CarryForwardEntry[]> = {};
    for (const s of activeSpaces) {
      map[s.id] = computeCarryForwardForSpace(s.id, priorInvoices);
    }
    return map;
  }, [activeSpaces, priorInvoices]);

  const [enabledAutoCf, setEnabledAutoCf] = useState<
    Record<string, Record<string, boolean>>
  >(() => {
    const init: Record<string, Record<string, boolean>> = {};
    for (const s of activeSpaces) {
      const detected = computeCarryForwardForSpace(s.id, priorInvoices);
      const flags: Record<string, boolean> = {};
      for (const entry of detected) {
        flags[entry.sourceInvoiceId] = true;
      }
      init[s.id] = flags;
    }
    return init;
  });

  const [manualCfBySpace, setManualCfBySpace] = useState<
    Record<string, ManualCfDraft>
  >({});

  // Layer 3: recurring deductions checked by default + per-cycle overrides + one-time additions
  const [enabledRecurring, setEnabledRecurring] = useState<
    Record<string, Record<string, boolean>>
  >(() => {
    const init: Record<string, Record<string, boolean>> = {};
    for (const s of activeSpaces) {
      const flags: Record<string, boolean> = {};
      for (const rule of s.recurringDeductions ?? []) {
        flags[rule.id] = Boolean(rule.active && rule.amount > 0);
      }
      init[s.id] = flags;
    }
    return init;
  });

  const [recurringAmtOverride, setRecurringAmtOverride] = useState<
    Record<string, Record<string, string>>
  >({});
  const [oneTimeBySpace, setOneTimeBySpace] = useState<
    Record<string, InvoiceDeductionItem[]>
  >({});
  const [oneTimeDraftBySpace, setOneTimeDraftBySpace] = useState<
    Record<string, OneTimeFormDraft>
  >({});
  const [expandedAdjustments, setExpandedAdjustments] = useState<
    Record<string, boolean>
  >({});
  const [oneTimeSeq, setOneTimeSeq] = useState(1);
  const [unlockedSpaces, setUnlockedSpaces] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const draft = useMemo(
    () => ({
      billingMonth,
      masterTotal: Number(masterTotal) || 0,
      masterFixed: Number(masterFixed) || 0,
      readings: activeSpaces.map((s) => {
        const base = readings[s.id] ?? {
          spaceId: s.id,
          prevReading: s.lastReading,
          currReading: s.lastReading,
          prevReadingOverridden: false,
        };
        const autoEntries = (autoCarryForwardBySpace[s.id] ?? []).filter(
          (entry) => enabledAutoCf[s.id]?.[entry.sourceInvoiceId] !== false
        );
        const manual = manualCfBySpace[s.id];
        const manualAmt = Math.round(Number(manual?.amount) || 0);
        const carryForwardBreakdown: CarryForwardEntry[] = [...autoEntries];
        if (manual && manualAmt > 0) {
          carryForwardBreakdown.push({
            sourceInvoiceId: "manual",
            billingMonth: "manual",
            description:
              manual.description.trim() ||
              (manual.type === "credit"
                ? "Manual utility advance/credit"
                : "Manual previous balance"),
            amount: manual.type === "credit" ? -manualAmt : manualAmt,
          });
        }

        const recurringItems: InvoiceDeductionItem[] = [];
        for (const rule of s.recurringDeductions ?? []) {
          const isOn =
            enabledRecurring[s.id]?.[rule.id] ??
            Boolean(rule.active && rule.amount > 0);
          if (!isOn) continue;
          const overrideRaw = recurringAmtOverride[s.id]?.[rule.id];
          const amt =
            overrideRaw !== undefined
              ? Math.max(0, Math.round(Number(overrideRaw) || 0))
              : Math.round(rule.amount);
          if (amt > 0) {
            recurringItems.push({
              id: rule.id,
              label: rule.label,
              amount: amt,
              kind: "recurring",
            });
          }
        }
        const oneTimes = oneTimeBySpace[s.id] ?? [];

        return {
          ...base,
          carryForwardBreakdown,
          deductions: [...recurringItems, ...oneTimes],
        };
      }),
    }),
    [
      activeSpaces,
      autoCarryForwardBySpace,
      billingMonth,
      enabledAutoCf,
      enabledRecurring,
      manualCfBySpace,
      masterFixed,
      masterTotal,
      oneTimeBySpace,
      readings,
      recurringAmtOverride,
    ]
  );

  const validationErrors = useMemo(
    () => validateMonthlyBillingDraft(activeSpaces, draft, existingMonths),
    [activeSpaces, draft, existingMonths]
  );

  const parsedMaintenanceFee = useMemo(() => {
    const n = Number(maintenanceFeeInput);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.round(n);
  }, [maintenanceFeeInput]);

  const preview = useMemo(
    () => calculateMonthlyBilling(activeSpaces, draft, parsedMaintenanceFee),
    [activeSpaces, draft, parsedMaintenanceFee]
  );

  const previewMap = useMemo(
    () => new Map(preview.items.map((item) => [item.spaceId, item])),
    [preview.items]
  );

  const adjustmentSummary = useMemo(() => {
    let cfSpaces = 0;
    let dedSpaces = 0;
    for (const item of preview.items) {
      if (item.carryForwardAmount !== 0) cfSpaces += 1;
      if (item.deductionTotal > 0) dedSpaces += 1;
    }
    return { cfSpaces, dedSpaces };
  }, [preview.items]);

  function addOneTimeDeduction(
    spaceId: string,
    labelInput: string,
    amountInput: number
  ) {
    const label = labelInput.trim().slice(0, 120);
    const amount = Math.round(amountInput);
    if (!label || !Number.isFinite(amount) || amount <= 0) return;
    const item: InvoiceDeductionItem = {
      id: `ot-${billingMonth || "bill"}-${oneTimeSeq}`,
      label,
      amount,
      kind: "one-time",
    };
    setOneTimeSeq((n) => n + 1);
    setOneTimeBySpace((prev) => ({
      ...prev,
      [spaceId]: [...(prev[spaceId] ?? []), item].slice(0, 12),
    }));
    setOneTimeDraftBySpace((prev) => ({
      ...prev,
      [spaceId]: { label: "", amount: "" },
    }));
  }

  function removeOneTimeDeduction(spaceId: string, id: string) {
    setOneTimeBySpace((prev) => ({
      ...prev,
      [spaceId]: (prev[spaceId] ?? []).filter((d) => d.id !== id),
    }));
  }

  function updateReading(
    spaceId: string,
    patch: Partial<MeterReadingDraft>
  ) {
    setReadings((prev) => {
      const current = prev[spaceId] ?? {
        spaceId,
        prevReading: 0,
        currReading: 0,
        prevReadingOverridden: false,
      };
      return {
        ...prev,
        [spaceId]: { ...current, ...patch },
      };
    });
  }

  function toggleUnlockPrev(space: Space) {
    const currentlyUnlocked = Boolean(unlockedSpaces[space.id]);
    if (currentlyUnlocked) {
      setUnlockedSpaces((prev) => ({ ...prev, [space.id]: false }));
      updateReading(space.id, {
        prevReading: space.lastReading,
        prevReadingOverridden: false,
      });
    } else {
      setUnlockedSpaces((prev) => ({ ...prev, [space.id]: true }));
      updateReading(space.id, {
        prevReadingOverridden: true,
      });
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (validationErrors.length > 0) return;
    setSubmitError(null);
    setSubmitting(true);
    try {
      await onGenerate(preview);
      onOpenChange(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to generate monthly bills."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function renderAdjustmentPanel(space: Space, cfAmt: number, dedAmt: number) {
    const autoEntries = autoCarryForwardBySpace[space.id] ?? [];
    const recurringRules = space.recurringDeductions ?? [];
    const oneTimes = oneTimeBySpace[space.id] ?? [];
    const oneTimeDraft = oneTimeDraftBySpace[space.id] ?? {
      label: "",
      amount: "",
    };
    const manualCf = manualCfBySpace[space.id] ?? {
      type: "arrears" as const,
      amount: "",
      description: "",
    };

    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
        {/* Left: Carry-Forward & Manual Adjustment */}
        <div className="rounded-lg border bg-background p-3 space-y-2.5">
          <div className="font-semibold text-foreground flex items-center justify-between">
            <span>Carry-Forward Balance &amp; Manual Adj.</span>
            <span className="font-mono text-[11px] text-muted-foreground">
              Net: {cfAmt >= 0 ? "+" : "-"}
              {formatINR(Math.abs(cfAmt))}
            </span>
          </div>

          {autoEntries.length > 0 ? (
            <div className="space-y-1.5">
              {autoEntries.map((cf) => {
                const checked =
                  enabledAutoCf[space.id]?.[cf.sourceInvoiceId] !== false;
                return (
                  <label
                    key={cf.sourceInvoiceId}
                    className="flex items-center justify-between gap-2 rounded border px-2 py-1.5 cursor-pointer hover:bg-muted/40"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Checkbox
                        checked={checked}
                        aria-label={`Include carry-forward from ${formatMonthLabel(cf.billingMonth)} for #${space.shop}`}
                        onCheckedChange={(nextChecked) =>
                          setEnabledAutoCf((prev) => ({
                            ...prev,
                            [space.id]: {
                              ...(prev[space.id] ?? {}),
                              [cf.sourceInvoiceId]: Boolean(nextChecked),
                            },
                          }))
                        }
                      />
                      <span className="truncate">
                        {formatMonthLabel(cf.billingMonth)} — {cf.description}
                      </span>
                    </span>
                    <span
                      className={`font-mono font-semibold shrink-0 ${
                        cf.amount > 0
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {cf.amount > 0 ? "+" : "-"}
                      {formatINR(Math.abs(cf.amount))}
                    </span>
                  </label>
                );
              })}
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              No unpaid utility balance or prior credit detected.
            </p>
          )}

          <div className="pt-1.5 border-t space-y-1.5">
            <div className="text-[11px] font-medium text-muted-foreground">
              Optional Manual Adjustment (Utility only)
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Select
                value={manualCf.type}
                onValueChange={(val) =>
                  setManualCfBySpace((prev) => ({
                    ...prev,
                    [space.id]: {
                      ...manualCf,
                      type: val === "credit" ? "credit" : "arrears",
                    },
                  }))
                }
              >
                <SelectTrigger
                  aria-label={`Manual adjustment type for space #${space.shop}`}
                  className="h-7 w-36 text-xs bg-background"
                >
                  <SelectValue>
                    {manualCf.type === "credit"
                      ? "- Advance Credit"
                      : "+ Add Arrears"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="arrears">+ Add Arrears</SelectItem>
                  <SelectItem value="credit">- Advance Credit</SelectItem>
                </SelectContent>
              </Select>
              <Input
                aria-label={`Manual adjustment amount for space #${space.shop}`}
                type="number"
                min={0}
                placeholder="₹ Amt"
                className="h-7 w-24 font-mono text-xs"
                value={manualCf.amount}
                onChange={(e) =>
                  setManualCfBySpace((prev) => ({
                    ...prev,
                    [space.id]: {
                      ...manualCf,
                      amount: e.target.value,
                    },
                  }))
                }
              />
              <Input
                aria-label={`Manual adjustment reason for space #${space.shop}`}
                type="text"
                placeholder="Reason / note"
                className="h-7 flex-1 min-w-[120px] text-xs"
                value={manualCf.description}
                onChange={(e) =>
                  setManualCfBySpace((prev) => ({
                    ...prev,
                    [space.id]: {
                      ...manualCf,
                      description: e.target.value,
                    },
                  }))
                }
              />
            </div>
          </div>
        </div>

        {/* Right: Recurring Override & One-Time Utility Deductions */}
        <div className="rounded-lg border bg-background p-3 space-y-2.5">
          <div className="font-semibold text-foreground flex items-center justify-between">
            <span>Utility Deductions (Never affects Rent)</span>
            <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
              -{formatINR(dedAmt)}
            </span>
          </div>

          {recurringRules.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-muted-foreground">
                Recurring Rules (override for this month only)
              </div>
              {recurringRules.map((rule) => {
                const isOn =
                  enabledRecurring[space.id]?.[rule.id] ??
                  Boolean(rule.active && rule.amount > 0);
                const overrideVal =
                  recurringAmtOverride[space.id]?.[rule.id] ??
                  String(rule.amount);
                return (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between gap-2 rounded border px-2 py-1"
                  >
                    <label className="flex items-center gap-2 cursor-pointer min-w-0">
                      <Checkbox
                        checked={isOn}
                        aria-label={`Apply ${rule.label} deduction for #${space.shop}`}
                        onCheckedChange={(nextChecked) =>
                          setEnabledRecurring((prev) => ({
                            ...prev,
                            [space.id]: {
                              ...(prev[space.id] ?? {}),
                              [rule.id]: Boolean(nextChecked),
                            },
                          }))
                        }
                      />
                      <span className="truncate font-medium">{rule.label}</span>
                    </label>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[11px] text-muted-foreground">
                        ₹
                      </span>
                      <Input
                        aria-label={`${rule.label} override amount for space #${space.shop}`}
                        type="number"
                        min={0}
                        disabled={!isOn}
                        className="h-6 w-20 font-mono text-xs"
                        value={overrideVal}
                        onChange={(e) =>
                          setRecurringAmtOverride((prev) => ({
                            ...prev,
                            [space.id]: {
                              ...(prev[space.id] ?? {}),
                              [rule.id]: e.target.value,
                            },
                          }))
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {oneTimes.length > 0 && (
            <div className="space-y-1">
              <div className="text-[11px] font-medium text-muted-foreground">
                One-Time Deductions (This Month)
              </div>
              {oneTimes.map((ot) => (
                <div
                  key={ot.id}
                  className="flex items-center justify-between gap-2 rounded border border-emerald-500/25 bg-emerald-500/5 px-2 py-1"
                >
                  <span className="truncate">{ot.label}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      -{formatINR(ot.amount)}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => removeOneTimeDeduction(space.id, ot.id)}
                      aria-label={`Remove ${ot.label} from #${space.shop}`}
                    >
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-1.5 border-t space-y-1.5">
            {propertyPresets.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[11px] text-muted-foreground mr-1">
                  Quick add:
                </span>
                {propertyPresets.map((preset) => (
                  <Button
                    key={preset.id}
                    type="button"
                    size="xs"
                    variant="outline"
                    className="h-5 px-1.5 text-[10px]"
                    onClick={() =>
                      addOneTimeDeduction(space.id, preset.label, preset.amount)
                    }
                  >
                    + {preset.label} (₹{preset.amount})
                  </Button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              <Input
                aria-label={`One-time deduction reason for space #${space.shop}`}
                type="text"
                placeholder="One-time reason (e.g., Bulb/Plumber)"
                className="h-7 flex-1 min-w-[140px] text-xs"
                value={oneTimeDraft.label}
                onChange={(e) =>
                  setOneTimeDraftBySpace((prev) => ({
                    ...prev,
                    [space.id]: {
                      ...oneTimeDraft,
                      label: e.target.value,
                    },
                  }))
                }
              />
              <Input
                aria-label={`One-time deduction amount for space #${space.shop}`}
                type="number"
                min={1}
                placeholder="₹ Amt"
                className="h-7 w-20 font-mono text-xs"
                value={oneTimeDraft.amount}
                onChange={(e) =>
                  setOneTimeDraftBySpace((prev) => ({
                    ...prev,
                    [space.id]: {
                      ...oneTimeDraft,
                      amount: e.target.value,
                    },
                  }))
                }
              />
              <Button
                type="button"
                size="xs"
                variant="secondary"
                className="h-7"
                disabled={
                  !oneTimeDraft.label.trim() || !(Number(oneTimeDraft.amount) > 0)
                }
                onClick={() =>
                  addOneTimeDeduction(
                    space.id,
                    oneTimeDraft.label,
                    Number(oneTimeDraft.amount)
                  )
                }
              >
                <Plus className="mr-1 h-3 w-3" />
                Add
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden">
        <DialogHeader className="border-b border-[var(--cb-line)] pb-3.5 shrink-0">
          <div className="flex items-start gap-3 pr-8">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
              <ReceiptIndianRupee className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="flex items-center gap-1.5">
                <span>Generate Monthly Utility Bills — {propertyName}</span>
                <InfoHint text="Enter master electricity totals and current sub-meter readings to create monthly bills." />
              </DialogTitle>
              <DialogDescription className="mt-0.5">
                Enter master utility bill totals and current sub-meter readings for all{" "}
                <strong>{activeSpaces.length}</strong> active spaces.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden md:flex md:flex-col gap-3 space-y-3 md:space-y-0 pr-0.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="billing-month">Billing Month</Label>
              <Input
                id="billing-month"
                type="month"
                required
                value={billingMonth}
                onChange={(e) => setBillingMonth(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="master-total">Master Total Bill (₹)</Label>
              <Input
                id="master-total"
                type="number"
                min={0}
                step="0.01"
                required
                placeholder="e.g., 25000"
                value={masterTotal}
                onChange={(e) => setMasterTotal(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="master-fixed">Master Fixed Charges (₹)</Label>
              <Input
                id="master-fixed"
                type="number"
                min={0}
                step="0.01"
                required
                placeholder="e.g., 3000"
                value={masterFixed}
                onChange={(e) => setMasterFixed(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="billing-maint" className="inline-flex items-center gap-1">
                <span>Maintenance / Space (₹)</span>
                <InfoHint text="Pre-filled from this property's default setting; editable for this billing cycle." />
              </Label>
              <Input
                id="billing-maint"
                type="number"
                min={0}
                step="1"
                required
                value={maintenanceFeeInput}
                onChange={(e) => setMaintenanceFeeInput(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 rounded-[18px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-3.5 text-xs">
            <div>
              <div className="text-muted-foreground">Consumption Pool</div>
              <div className="font-semibold text-sm">
                {formatINR(preview.masterConsumption, 2)}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Total Sub-Units</div>
              <div className="font-semibold text-sm">{preview.totalSubUnits} kWh</div>
            </div>
            <div>
              <div className="flex items-center gap-1 text-muted-foreground">
                <span>Effective Rate</span>
                <InfoHint text="Consumption pool divided by total sub-meter units used across all active spaces." />
              </div>
              <div className="font-semibold text-sm">
                {formatINR(preview.perUnitRate, 2)} / kWh
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Shared Fixed / Space</div>
              <div className="font-semibold text-sm">
                {formatINR(preview.sharedFixedCharge, 2)}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Maintenance / Space</div>
              <div className="font-semibold text-sm">
                {formatINR(preview.maintenanceFee)}
              </div>
            </div>
          </div>

          {(adjustmentSummary.cfSpaces > 0 || adjustmentSummary.dedSpaces > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-[color-mix(in_srgb,var(--cb-warn)_30%,transparent)] bg-[var(--cb-warn-soft)] px-3.5 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-[var(--cb-warn)]">
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Auto-applied utility adjustments:{" "}
                  <strong>{adjustmentSummary.cfSpaces}</strong> space(s) with carry-forward balance,{" "}
                  <strong>{adjustmentSummary.dedSpaces}</strong> space(s) with utility deductions.
                </span>
              </div>
              <span className="text-[11px] text-muted-foreground">
                Click &ldquo;Adjust&rdquo; on any row to customize for this month only.
              </span>
            </div>
          )}

          <div className="md:overflow-auto md:flex-1 md:min-h-0 border border-[var(--cb-line)] bg-[var(--cb-surface-2)] rounded-[18px]">
            {/* Mobile Space Reading Cards (< md) */}
            <div className="md:hidden divide-y divide-border">
              {activeSpaces.length === 0 ? (
                <div className="text-center text-muted-foreground py-8 px-4 text-sm">
                  No Active spaces found. Add or activate spaces in Spaces Directory first.
                </div>
              ) : (
                activeSpaces.map((space) => {
                  const entry = readings[space.id] ?? {
                    spaceId: space.id,
                    prevReading: space.lastReading,
                    currReading: space.lastReading,
                    prevReadingOverridden: false,
                  };
                  const isUnlocked = Boolean(unlockedSpaces[space.id]);
                  const line = previewMap.get(space.id);
                  const isExpanded = Boolean(expandedAdjustments[space.id]);
                  const cfAmt = line?.carryForwardAmount ?? 0;
                  const dedAmt = line?.deductionTotal ?? 0;
                  const excessCredit = line?.excessCreditGenerated ?? 0;

                  return (
                    <div key={space.id} className="p-3.5 space-y-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">
                            #{space.shop} — {space.businessName}
                          </div>
                          <div className="text-muted-foreground truncate">
                            {space.type} • {space.name}
                          </div>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          <div className="font-semibold text-sm">
                            {formatINR(line?.totalDue ?? 0)}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            {line?.unitsConsumed ?? 0} kWh
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <Label
                            htmlFor={`mob-prev-${space.id}`}
                            className="text-[11px]"
                          >
                            Prev (kWh)
                          </Label>
                          <div className="flex items-center gap-1">
                            <Input
                              id={`mob-prev-${space.id}`}
                              type="number"
                              min={0}
                              step="0.01"
                              className="font-mono h-8 text-xs"
                              disabled={!isUnlocked}
                              value={entry.prevReading}
                              onChange={(e) =>
                                updateReading(space.id, {
                                  prevReading: Number(e.target.value) || 0,
                                  prevReadingOverridden: true,
                                })
                              }
                            />
                            <Button
                              type="button"
                              variant={isUnlocked ? "secondary" : "ghost"}
                              size="icon"
                              aria-label={
                                isUnlocked
                                  ? `Lock previous reading for space #${space.shop}`
                                  : `Unlock previous reading for space #${space.shop}`
                              }
                              onClick={() => toggleUnlockPrev(space)}
                            >
                              {isUnlocked ? (
                                <Unlock className="h-3.5 w-3.5 text-tone-outstanding" />
                              ) : (
                                <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                              )}
                            </Button>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label
                            htmlFor={`mob-curr-${space.id}`}
                            className="text-[11px]"
                          >
                            Curr (kWh)
                          </Label>
                          <Input
                            id={`mob-curr-${space.id}`}
                            type="number"
                            min={0}
                            step="0.01"
                            className="font-mono h-8 text-xs"
                            value={entry.currReading}
                            onChange={(e) =>
                              updateReading(space.id, {
                                currReading: Number(e.target.value) || 0,
                              })
                            }
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-muted-foreground font-mono">
                            Energy: {formatINR(line?.unitCost ?? 0, 2)}
                          </span>
                          {cfAmt !== 0 && (
                            <Badge variant="outline" className="text-[10px] font-mono">
                              {cfAmt > 0 ? "+" : "-"}
                              {formatINR(Math.abs(cfAmt))} CF
                            </Badge>
                          )}
                          {dedAmt > 0 && (
                            <Badge variant="outline" className="text-[10px] font-mono">
                              -{formatINR(dedAmt)} Ded
                            </Badge>
                          )}
                          {excessCredit > 0 && (
                            <Badge variant="outline" className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300">
                              +{formatINR(excessCredit)} credit
                            </Badge>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          variant={isExpanded ? "secondary" : "outline"}
                          onClick={() =>
                            setExpandedAdjustments((prev) => ({
                              ...prev,
                              [space.id]: !prev[space.id],
                            }))
                          }
                        >
                          <SlidersHorizontal className="mr-1 h-3 w-3" />
                          Adjust
                        </Button>
                      </div>

                      {isExpanded && (
                        <div className="pt-1">
                          {renderAdjustmentPanel(space, cfAmt, dedAmt)}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Billing Table (>= md) */}
            <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Space</TableHead>
                  <TableHead>Prev Reading (kWh)</TableHead>
                  <TableHead>Curr Reading (kWh)</TableHead>
                  <TableHead className="text-right">Units</TableHead>
                  <TableHead className="text-right">Energy Cost</TableHead>
                  <TableHead>Carry-Fwd &amp; Deductions</TableHead>
                  <TableHead className="text-right">Utility Total Due</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeSpaces.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="text-center text-muted-foreground py-8"
                    >
                      No Active spaces found. Add or activate spaces in Spaces Directory first.
                    </TableCell>
                  </TableRow>
                ) : (
                  activeSpaces.map((space) => {
                    const entry = readings[space.id] ?? {
                      spaceId: space.id,
                      prevReading: space.lastReading,
                      currReading: space.lastReading,
                      prevReadingOverridden: false,
                    };
                    const isUnlocked = Boolean(unlockedSpaces[space.id]);
                    const line = previewMap.get(space.id);
                    const isExpanded = Boolean(expandedAdjustments[space.id]);
                    const cfAmt = line?.carryForwardAmount ?? 0;
                    const dedAmt = line?.deductionTotal ?? 0;
                    const excessCredit = line?.excessCreditGenerated ?? 0;

                    return (
                      <Fragment key={space.id}>
                        <TableRow>
                          <TableCell>
                            <div className="font-medium">
                              {space.shop} — {space.businessName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {space.type} • {space.name}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              <Input
                                aria-label={`Previous reading for space #${space.shop}`}
                                type="number"
                                min={0}
                                step="0.01"
                                className="w-28 font-mono"
                                disabled={!isUnlocked}
                                value={entry.prevReading}
                                onChange={(e) =>
                                  updateReading(space.id, {
                                    prevReading: Number(e.target.value) || 0,
                                    prevReadingOverridden: true,
                                  })
                                }
                              />
                              <Button
                                type="button"
                                variant={isUnlocked ? "secondary" : "ghost"}
                                size="icon"
                                aria-label={
                                  isUnlocked
                                    ? `Reset and lock previous reading for space #${space.shop}`
                                    : `Unlock previous reading for space #${space.shop}`
                                }
                                title={
                                  isUnlocked
                                    ? "Reset to saved reading & lock"
                                    : "Unlock previous reading (faulty/replaced meter)"
                                }
                                onClick={() => toggleUnlockPrev(space)}
                              >
                                {isUnlocked ? (
                                  <Unlock className="h-4 w-4 text-tone-outstanding" />
                                ) : (
                                  <Lock className="h-4 w-4 text-muted-foreground" />
                                )}
                              </Button>
                            </div>
                            {isUnlocked && (
                              <Badge variant="outline" className="mt-1 text-[10px]">
                                Meter override active
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Input
                              aria-label={`Current reading for space #${space.shop}`}
                              type="number"
                              min={0}
                              step="0.01"
                              className="w-28 font-mono"
                              value={entry.currReading}
                              onChange={(e) =>
                                updateReading(space.id, {
                                  currReading: Number(e.target.value) || 0,
                                })
                              }
                            />
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {line?.unitsConsumed ?? 0}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {formatINR(line?.unitCost ?? 0, 2)}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {cfAmt !== 0 && (
                                <Badge
                                  variant="outline"
                                  className={
                                    cfAmt > 0
                                      ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-mono text-[10px]"
                                      : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono text-[10px]"
                                  }
                                >
                                  {cfAmt > 0 ? "+" : "-"}
                                  {formatINR(Math.abs(cfAmt))} CF
                                </Badge>
                              )}
                              {dedAmt > 0 && (
                                <Badge
                                  variant="outline"
                                  className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono text-[10px]"
                                >
                                  -{formatINR(dedAmt)} Ded.
                                </Badge>
                              )}
                              <Button
                                type="button"
                                size="xs"
                                variant={isExpanded ? "secondary" : "outline"}
                                className="h-6 text-[11px]"
                                onClick={() =>
                                  setExpandedAdjustments((prev) => ({
                                    ...prev,
                                    [space.id]: !prev[space.id],
                                  }))
                                }
                              >
                                <SlidersHorizontal className="mr-1 h-3 w-3" />
                                Adjust
                                {isExpanded ? (
                                  <ChevronUp className="ml-1 h-3 w-3" />
                                ) : (
                                  <ChevronDown className="ml-1 h-3 w-3" />
                                )}
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            <div className="font-semibold">
                              {formatINR(line?.totalDue ?? 0)}
                            </div>
                            {(cfAmt !== 0 || dedAmt > 0) && (
                              <div className="text-[10px] text-muted-foreground">
                                Base {formatINR(line?.baseUtilityTotal ?? 0)}
                              </div>
                            )}
                            {excessCredit > 0 && (
                              <div className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                                +{formatINR(excessCredit)} credit next mo
                              </div>
                            )}
                          </TableCell>
                        </TableRow>

                        {isExpanded && (
                          <TableRow className="bg-muted/30 hover:bg-muted/30">
                            <TableCell colSpan={7} className="p-3">
                              {renderAdjustmentPanel(space, cfAmt, dedAmt)}
                            </TableCell>
                          </TableRow>
                        )}
                      </Fragment>
                    );
                  })
                )}
              </TableBody>
            </Table>
            </div>
          </div>
          </div>

          {validationErrors.length > 0 && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <ul className="list-disc pl-4 space-y-0.5 text-xs">
                  {validationErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}

          {submitError && (
            <Alert variant="destructive">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              <X className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || validationErrors.length > 0}
            >
              {submitting ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
              )}
              Generate &amp; Save Invoices
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
