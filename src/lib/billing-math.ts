import type {
  CalculatedLineItem,
  DashboardMetrics,
  Invoice,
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

export function getPaymentStatus(
  payment: Pick<Invoice, "rentPaid" | "electricityPaid" | "maintenancePaid">
): PaymentStatus {
  const { rentPaid, electricityPaid, maintenancePaid } = payment;
  if (rentPaid && electricityPaid && maintenancePaid) {
    return "Fully Cleared";
  }
  if (!rentPaid && !electricityPaid && !maintenancePaid) {
    return "Unpaid";
  }
  return "Partial";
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
    return {
      space,
      prevReading,
      currReading,
      prevReadingOverridden,
      unitsConsumed,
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
    }) => {
      const rawUnitCost = unitsConsumed * perUnitRate;
      const totalDue = Math.round(
        rawUnitCost + sharedFixedCharge + maintenanceFee
      );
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

export function getInvoiceElectricityAmount(
  invoice: Pick<Invoice, "totalDue" | "maintenance" | "unitCost" | "fixedCost">
): number {
  // Matches Math.round(unitCost + fixedCost) when maintenance is an integer (500)
  // so that paying all 3 components equals totalDue + rentAmount without rounding drift.
  return Math.max(0, invoice.totalDue - invoice.maintenance);
}

export function getInvoiceExpectedTotal(
  invoice: Pick<Invoice, "totalDue" | "rentAmount">
): number {
  return invoice.totalDue + invoice.rentAmount;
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
  >
): number {
  let collected = 0;
  if (invoice.rentPaid) {
    collected += invoice.rentAmount;
  }
  if (invoice.electricityPaid) {
    collected += getInvoiceElectricityAmount(invoice);
  }
  if (invoice.maintenancePaid) {
    collected += invoice.maintenance;
  }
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
