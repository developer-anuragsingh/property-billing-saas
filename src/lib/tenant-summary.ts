import {
  formatINR,
  formatMonthLabel,
  getInvoiceCollectedAmount,
  getInvoiceElectricityAmount,
  getInvoiceExpectedTotal,
  getInvoiceMaintenanceShare,
  getInvoiceRemainingUtilityDue,
  getInvoiceUtilityCollectedAmount,
  getInvoiceUtilityEffectiveTarget,
} from "@/lib/billing-math";
import { escapeCsvCell, triggerCsvDownload } from "@/lib/export-utils";
import type {
  Invoice,
  PaymentStatus,
  Space,
  SpaceStatus,
  WhatsAppContact,
} from "@/types/billing";

export type SummaryTimeRange = "3m" | "6m" | "1y" | "2y" | "5y" | "all";

export type SummaryComponentFilter =
  | "all"
  | "rent_due"
  | "electricity_due"
  | "maintenance_due"
  | "any_due"
  | "cleared";

export type SummarySortBy = "due_desc" | "paid_desc" | "shop_asc" | "name_asc";

export const SUMMARY_TIME_RANGES: Array<{
  id: SummaryTimeRange;
  label: string;
  shortLabel: string;
  months: number | null;
}> = [
  { id: "3m", label: "Last 3 Months", shortLabel: "3M", months: 3 },
  { id: "6m", label: "Last 6 Months", shortLabel: "6M", months: 6 },
  { id: "1y", label: "Last 1 Year", shortLabel: "1Y", months: 12 },
  { id: "2y", label: "Last 2 Years", shortLabel: "2Y", months: 24 },
  { id: "5y", label: "Last 5 Years", shortLabel: "5Y", months: 60 },
  { id: "all", label: "All Time", shortLabel: "All", months: null },
];

export interface ComponentPaymentAggregate {
  paidCount: number;
  dueCount: number;
  paidAmount: number;
  dueAmount: number;
  totalAmount: number;
}

export interface TenantPaymentSummary {
  key: string;
  propertyId: string;
  propertyName: string;
  spaceId: string;
  shop: string;
  type: Invoice["type"];
  businessName: string;
  tenantName: string;
  phone?: string;
  whatsappContacts?: WhatsAppContact[];
  spaceStatus: SpaceStatus | "Unknown";
  monthsCount: number;
  latestMonth: string;
  rent: ComponentPaymentAggregate;
  electricity: ComponentPaymentAggregate;
  maintenance: ComponentPaymentAggregate;
  totalExpected: number;
  totalPaid: number;
  totalDue: number;
  overallStatus: PaymentStatus;
  invoices: Invoice[];
}

export interface SummaryTotals {
  totalTenants: number;
  clearedTenants: number;
  totalInvoices: number;
  totalExpected: number;
  totalPaid: number;
  totalDue: number;
  rent: ComponentPaymentAggregate;
  electricity: ComponentPaymentAggregate;
  maintenance: ComponentPaymentAggregate;
}

function emptyAggregate(): ComponentPaymentAggregate {
  return {
    paidCount: 0,
    dueCount: 0,
    paidAmount: 0,
    dueAmount: 0,
    totalAmount: 0,
  };
}

function addToAggregate(
  agg: ComponentPaymentAggregate,
  amount: number,
  isPaid: boolean
): void {
  agg.totalAmount += amount;
  if (isPaid) {
    agg.paidCount += 1;
    agg.paidAmount += amount;
  } else {
    agg.dueCount += 1;
    agg.dueAmount += amount;
  }
}

/**
 * Returns the inclusive starting YYYY-MM month for a calendar lookback range
 * anchored at `refDate` (current month counts as month 1).
 */
export function getCutoffBillingMonth(
  range: SummaryTimeRange,
  refDate: Date = new Date()
): string | null {
  const entry = SUMMARY_TIME_RANGES.find((r) => r.id === range);
  if (!entry || entry.months === null) {
    return null;
  }

  const totalMonths = refDate.getFullYear() * 12 + refDate.getMonth();
  const cutoffTotal = totalMonths - (entry.months - 1);
  const year = Math.floor(cutoffTotal / 12);
  const monthIndex = ((cutoffTotal % 12) + 12) % 12;
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}

export function filterInvoicesByTimeRange(
  invoices: Invoice[],
  range: SummaryTimeRange,
  refDate: Date = new Date()
): Invoice[] {
  const cutoff = getCutoffBillingMonth(range, refDate);
  if (!cutoff) return invoices;
  return invoices.filter((inv) => inv.billingMonth >= cutoff);
}

/**
 * Aggregates invoices into tenant-centric payment ledgers split by
 * (propertyId, spaceId, tenantName) so tenant turnovers on the same space stay distinct.
 */
export function buildTenantPaymentSummaries(options: {
  invoices: Invoice[];
  propertyNamesById: ReadonlyMap<string, string>;
  spacesById?: ReadonlyMap<string, Space>;
  range: SummaryTimeRange;
  refDate?: Date;
}): TenantPaymentSummary[] {
  const { invoices, propertyNamesById, spacesById, range, refDate } = options;
  const scopedInvoices = filterInvoicesByTimeRange(invoices, range, refDate);

  const grouped = new Map<string, Invoice[]>();
  for (const inv of scopedInvoices) {
    const normalizedTenant = inv.tenantName.trim().toLowerCase() || "unnamed";
    const key = `${inv.propertyId}::${inv.spaceId}::${normalizedTenant}`;
    const list = grouped.get(key) ?? [];
    list.push(inv);
    grouped.set(key, list);
  }

  const summaries: TenantPaymentSummary[] = [];

  for (const [key, groupInvoices] of grouped.entries()) {
    const sorted = [...groupInvoices].sort((a, b) =>
      b.billingMonth.localeCompare(a.billingMonth)
    );
    const latest = sorted[0];
    const space = spacesById?.get(latest.spaceId);

    const rent = emptyAggregate();
    const electricity = emptyAggregate();
    const maintenance = emptyAggregate();
    let totalExpected = 0;
    let totalPaid = 0;

    for (const inv of sorted) {
      const elecAmount = getInvoiceElectricityAmount(inv);
      const maintAmount = getInvoiceMaintenanceShare(inv);
      const utilTarget = getInvoiceUtilityEffectiveTarget(inv);
      const utilCollected = getInvoiceUtilityCollectedAmount(inv);
      const partialPaid = !inv.electricityPaid && !inv.maintenancePaid && utilCollected > 0;
      const elecDone = inv.electricityPaid || (utilTarget === 0 && !inv.carriedForwardToMonth);
      const maintDone = inv.maintenancePaid || (utilTarget === 0 && !inv.carriedForwardToMonth);

      addToAggregate(rent, inv.rentAmount, inv.rentPaid);
      if (partialPaid) {
        const remaining = getInvoiceRemainingUtilityDue(inv);
        // Attribute partial collection proportionally so Elec + Maint due sum matches remaining balance
        const elecPortionPaid = Math.min(elecAmount, Math.max(0, utilCollected - maintAmount));
        const maintPortionPaid = Math.min(maintAmount, utilCollected);
        electricity.totalAmount += elecAmount;
        electricity.paidAmount += elecPortionPaid;
        electricity.dueAmount += Math.max(0, remaining - Math.max(0, maintAmount - maintPortionPaid));
        electricity.dueCount += 1;

        maintenance.totalAmount += maintAmount;
        maintenance.paidAmount += maintPortionPaid;
        maintenance.dueAmount += Math.max(0, maintAmount - maintPortionPaid);
        if (maintPortionPaid >= maintAmount) maintenance.paidCount += 1;
        else maintenance.dueCount += 1;
      } else {
        addToAggregate(electricity, elecAmount, elecDone);
        addToAggregate(maintenance, maintAmount, maintDone);
      }
      totalExpected += getInvoiceExpectedTotal(inv);
      totalPaid += getInvoiceCollectedAmount(inv);
    }

    const totalDue = Math.max(0, totalExpected - totalPaid);
    const overallStatus: PaymentStatus =
      totalDue === 0
        ? "Fully Cleared"
        : totalPaid === 0
          ? "Unpaid"
          : "Partial";

    summaries.push({
      key,
      propertyId: latest.propertyId,
      propertyName:
        propertyNamesById.get(latest.propertyId) ?? "Commercial Property",
      spaceId: latest.spaceId,
      shop: latest.shop,
      type: latest.type,
      businessName: latest.businessName,
      tenantName: latest.tenantName,
      phone: space?.phone,
      whatsappContacts: space?.whatsappContacts,
      spaceStatus: space?.status ?? "Unknown",
      monthsCount: sorted.length,
      latestMonth: latest.billingMonth,
      rent,
      electricity,
      maintenance,
      totalExpected,
      totalPaid,
      totalDue,
      overallStatus,
      invoices: sorted,
    });
  }

  return summaries;
}

export function filterAndSortTenantSummaries(
  summaries: TenantPaymentSummary[],
  options: {
    componentFilter: SummaryComponentFilter;
    searchQuery: string;
    sortBy: SummarySortBy;
    includeArchivedSpaces: boolean;
  }
): TenantPaymentSummary[] {
  const { componentFilter, searchQuery, sortBy, includeArchivedSpaces } =
    options;
  const q = searchQuery.trim().toLowerCase();

  const filtered = summaries.filter((item) => {
    if (!includeArchivedSpaces && item.spaceStatus === "Deleted") {
      return false;
    }

    if (componentFilter === "rent_due" && item.rent.dueCount === 0) return false;
    if (
      componentFilter === "electricity_due" &&
      item.electricity.dueCount === 0
    ) {
      return false;
    }
    if (
      componentFilter === "maintenance_due" &&
      item.maintenance.dueCount === 0
    ) {
      return false;
    }
    if (componentFilter === "any_due" && item.totalDue === 0) return false;
    if (componentFilter === "cleared" && item.totalDue > 0) return false;

    if (!q) return true;
    return (
      item.shop.toLowerCase().includes(q) ||
      item.businessName.toLowerCase().includes(q) ||
      item.tenantName.toLowerCase().includes(q) ||
      item.propertyName.toLowerCase().includes(q)
    );
  });

  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case "due_desc":
        if (b.totalDue !== a.totalDue) return b.totalDue - a.totalDue;
        return a.shop.localeCompare(b.shop, undefined, { numeric: true });
      case "paid_desc":
        if (b.totalPaid !== a.totalPaid) return b.totalPaid - a.totalPaid;
        return a.shop.localeCompare(b.shop, undefined, { numeric: true });
      case "shop_asc":
        return a.shop.localeCompare(b.shop, undefined, { numeric: true });
      case "name_asc":
        return a.tenantName.localeCompare(b.tenantName);
    }
  });
}

export function calculateSummaryTotals(
  summaries: TenantPaymentSummary[]
): SummaryTotals {
  const rent = emptyAggregate();
  const electricity = emptyAggregate();
  const maintenance = emptyAggregate();
  let clearedTenants = 0;
  let totalInvoices = 0;
  let totalExpected = 0;
  let totalPaid = 0;
  let totalDue = 0;

  for (const s of summaries) {
    if (s.totalDue === 0) clearedTenants += 1;
    totalInvoices += s.monthsCount;
    totalExpected += s.totalExpected;
    totalPaid += s.totalPaid;
    totalDue += s.totalDue;

    rent.paidCount += s.rent.paidCount;
    rent.dueCount += s.rent.dueCount;
    rent.paidAmount += s.rent.paidAmount;
    rent.dueAmount += s.rent.dueAmount;
    rent.totalAmount += s.rent.totalAmount;

    electricity.paidCount += s.electricity.paidCount;
    electricity.dueCount += s.electricity.dueCount;
    electricity.paidAmount += s.electricity.paidAmount;
    electricity.dueAmount += s.electricity.dueAmount;
    electricity.totalAmount += s.electricity.totalAmount;

    maintenance.paidCount += s.maintenance.paidCount;
    maintenance.dueCount += s.maintenance.dueCount;
    maintenance.paidAmount += s.maintenance.paidAmount;
    maintenance.dueAmount += s.maintenance.dueAmount;
    maintenance.totalAmount += s.maintenance.totalAmount;
  }

  return {
    totalTenants: summaries.length,
    clearedTenants,
    totalInvoices,
    totalExpected,
    totalPaid,
    totalDue,
    rent,
    electricity,
    maintenance,
  };
}

export function buildTenantConsolidatedPendingMessage(
  summary: TenantPaymentSummary,
  rangeLabel: string,
  options?: { includeRent?: boolean }
): string {
  const includeRent = options?.includeRent ?? false;
  const pendingMonths = summary.invoices.filter((inv) =>
    includeRent
      ? !inv.rentPaid || getInvoiceRemainingUtilityDue(inv) > 0
      : getInvoiceRemainingUtilityDue(inv) > 0
  );
  const utilityDueTotal =
    summary.electricity.dueAmount + summary.maintenance.dueAmount;
  const totalHeadingAmount = includeRent ? summary.totalDue : utilityDueTotal;

  const lines = [
    `*${summary.propertyName} — ${includeRent ? "Payment" : "Utility"} Summary (${rangeLabel})*`,
    `Space #${summary.shop} (${summary.type}) • ${summary.businessName} (${summary.tenantName})`,
  ];

  if (summary.electricity.dueAmount > 0) {
    lines.push(
      `• Electricity Due (${summary.electricity.dueCount} mo): ${formatINR(summary.electricity.dueAmount)}`
    );
  }
  if (summary.maintenance.dueAmount > 0) {
    lines.push(
      `• Maintenance Due (${summary.maintenance.dueCount} mo): ${formatINR(summary.maintenance.dueAmount)}`
    );
  }
  if (includeRent && summary.rent.dueAmount > 0) {
    lines.push(
      `• Monthly Rent Due (${summary.rent.dueCount} mo): ${formatINR(summary.rent.dueAmount)}`
    );
  }

  if (pendingMonths.length > 0) {
    const monthNames = pendingMonths
      .slice(0, 6)
      .map((inv) => formatMonthLabel(inv.billingMonth))
      .join(", ");
    lines.push(
      `Pending Months: ${monthNames}${pendingMonths.length > 6 ? ` (+${pendingMonths.length - 6} more)` : ""}`
    );
  }

  lines.push(
    includeRent
      ? `*Total Pending (Rent + Utility): ${formatINR(totalHeadingAmount)}*`
      : `*Total Utility Pending: ${formatINR(totalHeadingAmount)}*`
  );
  return lines.join("\n");
}

export function buildTenantSummaryCsv(
  summaries: TenantPaymentSummary[],
  rangeLabel: string
): string {
  const headers = [
    "Time Range",
    "Property",
    "Space",
    "Type",
    "Business Name",
    "Tenant Name",
    "Months Billed",
    "Rent Paid Months",
    "Rent Due Months",
    "Rent Due (INR)",
    "Electricity Paid Months",
    "Electricity Due Months",
    "Electricity Due (INR)",
    "Maintenance Paid Months",
    "Maintenance Due Months",
    "Maintenance Due (INR)",
    "Total Paid (INR)",
    "Total Pending (INR)",
    "Status",
  ];

  const rows = summaries.map((s) =>
    [
      rangeLabel,
      s.propertyName,
      s.shop,
      s.type,
      s.businessName,
      s.tenantName,
      s.monthsCount,
      s.rent.paidCount,
      s.rent.dueCount,
      s.rent.dueAmount,
      s.electricity.paidCount,
      s.electricity.dueCount,
      s.electricity.dueAmount,
      s.maintenance.paidCount,
      s.maintenance.dueCount,
      s.maintenance.dueAmount,
      s.totalPaid,
      s.totalDue,
      s.overallStatus,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return [headers.map(escapeCsvCell).join(","), ...rows].join("\n");
}

export function downloadTenantSummaryCsv(
  summaries: TenantPaymentSummary[],
  scopeLabel: string,
  rangeId: SummaryTimeRange,
  rangeLabel: string
): void {
  const csv = buildTenantSummaryCsv(summaries, rangeLabel);
  const safeScope = scopeLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  triggerCsvDownload(csv, `${safeScope}-tenant-summary-${rangeId}.csv`);
}
