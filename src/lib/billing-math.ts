import type {
  CalculatedLineItem,
  CarryForwardEntry,
  DashboardMetrics,
  Invoice,
  InvoiceDeductionItem,
  MonthlyBillingCalculation,
  MonthlyBillingDraft,
  PaymentStatus,
  Space,
} from "@/types/billing";

export const STANDARD_MAINTENANCE_FEE = 500;

export function roundCurrency2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatINR(amount: number, decimals = 0): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function formatMonthLabel(billingMonth: string): string {
  const [yearStr, monthStr] = billingMonth.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month || month < 1 || month > 12) {
    return billingMonth;
  }
  const date = new Date(Date.UTC(year, month - 1, 1));
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function getInvoiceUtilityEffectiveTarget(
  invoice: Pick<Invoice, "totalDue" | "carriedForwardAmount">
): number {
  const transferredOut = Math.max(0, invoice.carriedForwardAmount ?? 0);
  return Math.max(0, invoice.totalDue - transferredOut);
}

export function getInvoiceElectricityAmount(
  invoice: Pick<
    Invoice,
    | "totalDue"
    | "maintenance"
    | "unitCost"
    | "fixedCost"
    | "carriedForwardAmount"
  >
): number {
  const effectiveTarget = getInvoiceUtilityEffectiveTarget(invoice);
  const maintShare = Math.min(invoice.maintenance, effectiveTarget);
  return Math.max(0, effectiveTarget - maintShare);
}

export function getInvoiceMaintenanceShare(
  invoice: Pick<Invoice, "totalDue" | "maintenance" | "carriedForwardAmount">
): number {
  const effectiveTarget = getInvoiceUtilityEffectiveTarget(invoice);
  return Math.min(invoice.maintenance, effectiveTarget);
}

export function getInvoiceUtilityCollectedAmount(
  invoice: Pick<
    Invoice,
    | "totalDue"
    | "unitCost"
    | "fixedCost"
    | "maintenance"
    | "electricityPaid"
    | "maintenancePaid"
    | "utilityPartialPaid"
    | "carriedForwardAmount"
  >
): number {
  const effectiveTarget = getInvoiceUtilityEffectiveTarget(invoice);
  if (effectiveTarget === 0) return 0;

  if (invoice.electricityPaid && invoice.maintenancePaid) {
    return effectiveTarget;
  }

  const partial = Math.max(0, invoice.utilityPartialPaid ?? 0);
  if (!invoice.electricityPaid && !invoice.maintenancePaid) {
    return Math.min(effectiveTarget, partial);
  }

  const maintShare = getInvoiceMaintenanceShare(invoice);
  const elecShare = getInvoiceElectricityAmount(invoice);
  const toggled =
    (invoice.electricityPaid ? elecShare : 0) +
    (invoice.maintenancePaid ? maintShare : 0);
  return Math.min(effectiveTarget, Math.max(toggled, partial));
}

export function getInvoiceRemainingUtilityDue(
  invoice: Pick<
    Invoice,
    | "totalDue"
    | "unitCost"
    | "fixedCost"
    | "maintenance"
    | "electricityPaid"
    | "maintenancePaid"
    | "utilityPartialPaid"
    | "carriedForwardAmount"
  >
): number {
  return Math.max(
    0,
    getInvoiceUtilityEffectiveTarget(invoice) -
      getInvoiceUtilityCollectedAmount(invoice)
  );
}

export function getPaymentStatus(
  payment: Pick<Invoice, "rentPaid" | "electricityPaid" | "maintenancePaid"> &
    Partial<
      Pick<
        Invoice,
        | "totalDue"
        | "unitCost"
        | "fixedCost"
        | "maintenance"
        | "utilityPartialPaid"
        | "carriedForwardAmount"
      >
    >
): PaymentStatus {
  // Handle minimal objects gracefully when totalDue isn't supplied
  if (typeof payment.totalDue !== "number") {
    if (payment.rentPaid && payment.electricityPaid && payment.maintenancePaid) {
      return "Fully Cleared";
    }
    if (!payment.rentPaid && !payment.electricityPaid && !payment.maintenancePaid) {
      return "Unpaid";
    }
    return "Partial";
  }

  const normalized = {
    totalDue: payment.totalDue,
    maintenance: payment.maintenance ?? 0,
    unitCost: payment.unitCost ?? 0,
    fixedCost: payment.fixedCost ?? 0,
    rentPaid: payment.rentPaid,
    electricityPaid: payment.electricityPaid,
    maintenancePaid: payment.maintenancePaid,
    utilityPartialPaid: payment.utilityPartialPaid,
    carriedForwardAmount: payment.carriedForwardAmount,
  };

  const rentDone = normalized.rentPaid;
  const utilTarget = getInvoiceUtilityEffectiveTarget(normalized);
  const utilCollected = getInvoiceUtilityCollectedAmount(normalized);
  const utilDone = utilTarget === 0 || utilCollected >= utilTarget;

  if (rentDone && utilDone) {
    return "Fully Cleared";
  }
  if (!rentDone && utilCollected === 0) {
    return "Unpaid";
  }
  return "Partial";
}

export function computeCarryForwardForSpace(
  spaceId: string,
  priorInvoices: Invoice[]
): CarryForwardEntry[] {
  const spaceInvoices = priorInvoices
    .filter((inv) => inv.spaceId === spaceId && !inv.carriedForwardToMonth)
    .sort((a, b) => a.billingMonth.localeCompare(b.billingMonth));

  const entries: CarryForwardEntry[] = [];

  for (const inv of spaceInvoices) {
    const monthText = formatMonthLabel(inv.billingMonth);
    const remaining = getInvoiceRemainingUtilityDue(inv);
    if (remaining > 0) {
      const partialNote =
        (inv.utilityPartialPaid ?? 0) > 0
          ? ` (Bal. after ${formatINR(inv.utilityPartialPaid ?? 0)} paid)`
          : inv.electricityPaid && !inv.maintenancePaid
            ? " (Maint. unpaid)"
            : !inv.electricityPaid && inv.maintenancePaid
              ? " (Elec. unpaid)"
              : " (Unpaid utility)";

      entries.push({
        sourceInvoiceId: inv.id,
        billingMonth: inv.billingMonth,
        description: `${monthText}${partialNote}`,
        amount: Math.round(remaining),
      });
    } else if ((inv.excessCreditGenerated ?? 0) > 0) {
      entries.push({
        sourceInvoiceId: inv.id,
        billingMonth: inv.billingMonth,
        description: `Excess deduction credit (${monthText})`,
        amount: -Math.round(inv.excessCreditGenerated ?? 0),
      });
    }
  }

  return entries;
}

export function validateMonthlyBillingDraft(
  activeSpaces: Space[],
  draft: MonthlyBillingDraft,
  existingMonths: string[] = []
): string[] {
  const errors: string[] = [];

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(draft.billingMonth)) {
    errors.push("Billing month must be in YYYY-MM format.");
  }

  if (existingMonths.includes(draft.billingMonth)) {
    errors.push(`Bills for ${draft.billingMonth} have already been generated.`);
  }

  const latestExisting = [...existingMonths].sort().at(-1);
  if (latestExisting && draft.billingMonth <= latestExisting) {
    errors.push(
      `Billing month must be newer than the latest generated month (${latestExisting}).`
    );
  }

  if (activeSpaces.length === 0) {
    errors.push("At least one Active space is required to generate bills.");
  }

  if (!Number.isFinite(draft.masterTotal) || draft.masterTotal < 0) {
    errors.push("Master total bill amount must be 0 or greater.");
  }

  if (!Number.isFinite(draft.masterFixed) || draft.masterFixed < 0) {
    errors.push("Master fixed charges must be 0 or greater.");
  }

  if (draft.masterFixed > draft.masterTotal) {
    errors.push("Master fixed charges cannot exceed master total bill amount.");
  }

  const readingMap = new Map(draft.readings.map((r) => [r.spaceId, r]));
  let totalSubUnits = 0;

  for (const space of activeSpaces) {
    const entry = readingMap.get(space.id);
    if (!entry) {
      errors.push(`Missing meter reading for ${space.shop} (${space.businessName}).`);
      continue;
    }
    if (!Number.isFinite(entry.prevReading) || entry.prevReading < 0) {
      errors.push(`Previous reading for ${space.shop} must be 0 or greater.`);
    }
    if (!Number.isFinite(entry.currReading) || entry.currReading < 0) {
      errors.push(`Current reading for ${space.shop} must be 0 or greater.`);
    }
    if (entry.currReading < entry.prevReading) {
      errors.push(
        `Current reading (${entry.currReading}) cannot be less than previous reading (${entry.prevReading}) for ${space.shop}.`
      );
    }
    totalSubUnits += Math.max(0, entry.currReading - entry.prevReading);
  }

  const masterConsumption = draft.masterTotal - draft.masterFixed;
  if (masterConsumption > 0 && totalSubUnits === 0) {
    errors.push(
      "Total sub-meter units consumed is 0 while energy consumption charges are greater than 0."
    );
  }

  return errors;
}

export function calculateMonthlyBilling(
  activeSpaces: Space[],
  draft: MonthlyBillingDraft,
  maintenanceFee: number = STANDARD_MAINTENANCE_FEE
): MonthlyBillingCalculation {
  const activeSpacesCount = activeSpaces.length;
  const masterConsumption = Math.max(0, draft.masterTotal - draft.masterFixed);
  const sharedFixedCharge =
    activeSpacesCount > 0 ? draft.masterFixed / activeSpacesCount : 0;

  const readingMap = new Map(draft.readings.map((r) => [r.spaceId, r]));

  const spaceUnits = activeSpaces.map((space) => {
    const entry = readingMap.get(space.id);
    const prevReading = entry ? entry.prevReading : space.lastReading;
    const currReading = entry ? entry.currReading : space.lastReading;
    const prevReadingOverridden = entry?.prevReadingOverridden ?? false;
    const unitsConsumed = Math.max(0, currReading - prevReading);
    const carryForwardBreakdown: CarryForwardEntry[] = (
      entry?.carryForwardBreakdown ?? []
    )
      .filter((c) => c.amount !== 0 && Number.isFinite(c.amount))
      .map((c) => ({
        ...c,
        amount: Math.round(c.amount),
      }));
    const deductions: InvoiceDeductionItem[] = (
      entry?.deductions ??
      (space.recurringDeductions ?? [])
        .filter((r) => r.active && r.amount > 0)
        .map((r) => ({
          id: r.id,
          label: r.label,
          amount: Math.round(r.amount),
          kind: "recurring" as const,
        }))
    )
      .filter((d) => d.amount > 0 && Number.isFinite(d.amount))
      .map((d) => ({
        ...d,
        label: d.label.trim() || "Monthly Deduction",
        amount: Math.round(d.amount),
      }));

    return {
      space,
      prevReading,
      currReading,
      prevReadingOverridden,
      unitsConsumed,
      carryForwardBreakdown,
      deductions,
    };
  });

  const totalSubUnits = spaceUnits.reduce(
    (sum, item) => sum + item.unitsConsumed,
    0
  );

  const perUnitRate =
    totalSubUnits > 0 ? masterConsumption / totalSubUnits : 0;

  const items: CalculatedLineItem[] = spaceUnits.map(
    ({
      space,
      prevReading,
      currReading,
      prevReadingOverridden,
      unitsConsumed,
      carryForwardBreakdown,
      deductions,
    }) => {
      const rawUnitCost = unitsConsumed * perUnitRate;
      const baseUtilityTotal = Math.round(
        rawUnitCost + sharedFixedCharge + maintenanceFee
      );
      const carryForwardAmount = carryForwardBreakdown.reduce(
        (sum, c) => sum + c.amount,
        0
      );
      const deductionTotal = deductions.reduce((sum, d) => sum + d.amount, 0);
      const rawNet = baseUtilityTotal + carryForwardAmount - deductionTotal;
      const totalDue = Math.max(0, Math.round(rawNet));
      const excessCreditGenerated =
        rawNet < 0 ? Math.abs(Math.round(rawNet)) : 0;

      return {
        spaceId: space.id,
        shop: space.shop,
        type: space.type,
        businessName: space.businessName,
        tenantName: space.name,
        rentAmount: space.monthlyRent,
        prevReading,
        currReading,
        prevReadingOverridden,
        unitsConsumed: roundCurrency2(unitsConsumed),
        unitCost: roundCurrency2(rawUnitCost),
        fixedCost: roundCurrency2(sharedFixedCharge),
        maintenance: maintenanceFee,
        baseUtilityTotal,
        carryForwardAmount,
        carryForwardBreakdown,
        deductions,
        deductionTotal,
        excessCreditGenerated,
        totalDue,
      };
    }
  );

  return {
    billingMonth: draft.billingMonth,
    masterTotal: draft.masterTotal,
    masterFixed: draft.masterFixed,
    masterConsumption: roundCurrency2(masterConsumption),
    activeSpacesCount,
    sharedFixedCharge: roundCurrency2(sharedFixedCharge),
    maintenanceFee,
    totalSubUnits: roundCurrency2(totalSubUnits),
    perUnitRate,
    items,
  };
}

export function getInvoiceExpectedTotal(
  invoice: Pick<Invoice, "totalDue" | "rentAmount" | "carriedForwardAmount">
): number {
  return getInvoiceUtilityEffectiveTarget(invoice) + invoice.rentAmount;
}

export function getInvoiceCollectedAmount(
  invoice: Pick<
    Invoice,
    | "rentAmount"
    | "totalDue"
    | "unitCost"
    | "fixedCost"
    | "maintenance"
    | "rentPaid"
    | "electricityPaid"
    | "maintenancePaid"
    | "utilityPartialPaid"
    | "carriedForwardAmount"
  >
): number {
  let collected = 0;
  if (invoice.rentPaid) {
    collected += invoice.rentAmount;
  }
  collected += getInvoiceUtilityCollectedAmount(invoice);
  return collected;
}

export function calculateDashboardMetrics(invoices: Invoice[]): DashboardMetrics {
  let expectedRevenue = 0;
  let collected = 0;
  let clearedCount = 0;
  let partialCount = 0;
  let unpaidCount = 0;

  for (const invoice of invoices) {
    expectedRevenue += getInvoiceExpectedTotal(invoice);
    collected += getInvoiceCollectedAmount(invoice);

    const status = getPaymentStatus(invoice);
    if (status === "Fully Cleared") clearedCount += 1;
    else if (status === "Partial") partialCount += 1;
    else unpaidCount += 1;
  }

  return {
    expectedRevenue,
    collected,
    outstanding: Math.max(0, expectedRevenue - collected),
    clearedCount,
    partialCount,
    unpaidCount,
  };
}

export function groupInvoicesByMonth(
  invoices: Invoice[]
): Array<{ billingMonth: string; invoices: Invoice[] }> {
  const map = new Map<string, Invoice[]>();

  for (const inv of invoices) {
    const list = map.get(inv.billingMonth) ?? [];
    list.push(inv);
    map.set(inv.billingMonth, list);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([billingMonth, monthInvoices]) => ({
      billingMonth,
      invoices: [...monthInvoices].sort((a, b) =>
        a.shop.localeCompare(b.shop, undefined, { numeric: true })
      ),
    }));
}
