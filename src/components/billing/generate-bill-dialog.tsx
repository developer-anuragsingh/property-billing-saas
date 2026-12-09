"use client";

import { useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, Loader2, Lock, Receipt, Unlock } from "lucide-react";
import { InfoHint } from "@/components/ui/tooltip";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  formatINR,
  validateMonthlyBillingDraft,
} from "@/lib/billing-math";
import type {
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
  onGenerate: (calculation: MonthlyBillingCalculation) => Promise<void>;
}

function getDefaultNextMonth(existingMonths: string[]): string {
  const latest = [...existingMonths].sort().at(-1);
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
  const [unlockedSpaces, setUnlockedSpaces] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const draft = useMemo(
    () => ({
      billingMonth,
      masterTotal: Number(masterTotal) || 0,
      masterFixed: Number(masterFixed) || 0,
      readings: activeSpaces.map(
        (s) =>
          readings[s.id] ?? {
            spaceId: s.id,
            prevReading: s.lastReading,
            currReading: s.lastReading,
            prevReadingOverridden: false,
          }
      ),
    }),
    [activeSpaces, billingMonth, masterFixed, masterTotal, readings]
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden">
        <DialogHeader className="border-b border-border/60 pb-3">
          <div className="flex items-start gap-3 pr-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
              <Receipt className="h-5 w-5" />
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

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 overflow-hidden flex-1 min-h-0">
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

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 rounded-lg border bg-muted/40 p-3 text-xs">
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

          <div className="overflow-auto flex-1 min-h-0 border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Space</TableHead>
                  <TableHead>Prev Reading (kWh)</TableHead>
                  <TableHead>Curr Reading (kWh)</TableHead>
                  <TableHead className="text-right">Units</TableHead>
                  <TableHead className="text-right">Energy Cost</TableHead>
                  <TableHead className="text-right">Utility Total Due</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeSpaces.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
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

                    return (
                      <TableRow key={space.id}>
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
                        <TableCell className="text-right font-mono font-semibold">
                          {formatINR(line?.totalDue ?? 0)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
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
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || validationErrors.length > 0}
            >
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Generate &amp; Save Invoices
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
