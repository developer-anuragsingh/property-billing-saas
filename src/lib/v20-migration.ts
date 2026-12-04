import { roundCurrency2 } from "@/lib/billing-math";
import type {
  Invoice,
  Space,
  SpaceStatus,
  SpaceType,
} from "@/types/billing";

export interface V20RawTenant {
  id: string;
  type?: string;
  businessName?: string;
  name?: string;
  shop?: string;
  lastReading?: number | string;
  monthlyRent?: number | string;
  startDate?: string;
  endDate?: string;
  status?: string;
  timestampMs?: number;
}

export interface V20RawInvoice {
  id: string;
  tenantId?: string;
  tenantType?: string;
  businessName?: string;
  tenantName?: string;
  tenantShop?: string;
  billingMonth?: string;
  rawMonth?: string;
  prevReading?: number | string;
  currReading?: number | string;
  unitsConsumed?: number | string;
  perUnitRate?: number | string;
  unitCost?: number | string;
  fixedCost?: number | string;
  maintenance?: number | string;
  totalDue?: number | string;
  status?: string;
  rentAmount?: number | string;
  rentPaid?: boolean;
  electricityPaid?: boolean;
  maintenancePaid?: boolean;
  timestampMs?: number;
}

export interface V20BackupFile {
  sourceProjectId: string;
  exportedAt: string;
  tenants: V20RawTenant[];
  invoices: V20RawInvoice[];
}

export interface MappedV20Result {
  spaces: Space[];
  invoices: Invoice[];
  skippedInvoices: number;
  months: string[];
}

function normalizeSpaceType(rawType?: string): SpaceType {
  return rawType === "Showroom" ? "Showroom" : "Office";
}

function normalizeSpaceStatus(rawStatus?: string): SpaceStatus {
  if (rawStatus === "Vacant") return "Vacant";
  if (rawStatus === "Deleted") return "Deleted";
  return "Active";
}

function toNonNegNumber(value: unknown, fallback = 0): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

function parseBillingMonth(rawMonth?: string, displayMonth?: string): string | null {
  if (rawMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth.trim())) {
    return rawMonth.trim();
  }
  if (displayMonth) {
    const parsed = new Date(`${displayMonth} 01`);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, "0");
      return `${y}-${m}`;
    }
  }
  return null;
}

export function isV20BackupFile(data: unknown): data is V20BackupFile {
  if (!data || typeof data !== "object") return false;
  const obj = data as Record<string, unknown>;
  return Array.isArray(obj.tenants) && Array.isArray(obj.invoices);
}

export function mapV20BackupToSaas(
  backup: V20BackupFile,
  landlordId: string,
  propertyId: string,
  now: number = Date.now()
): MappedV20Result {
  const tenantIdToSpaceId = new Map<string, string>();

  const spaces: Space[] = backup.tenants.map((t) => {
    const spaceId = `${propertyId}_v20_${t.id}`;
    tenantIdToSpaceId.set(t.id, spaceId);
    const ts =
      typeof t.timestampMs === "number" && Number.isFinite(t.timestampMs)
        ? t.timestampMs
        : now;

    return {
      id: spaceId,
      landlordId,
      propertyId,
      type: normalizeSpaceType(t.type),
      shop: ((t.shop ?? "").trim() || t.id).slice(0, 50),
      businessName: (
        (t.businessName ?? "").trim() ||
        (t.name ?? "").trim() ||
        "Unknown Business"
      ).slice(0, 150),
      name: ((t.name ?? "").trim() || "Tenant").slice(0, 150),
      monthlyRent: toNonNegNumber(t.monthlyRent, 0),
      startDate: typeof t.startDate === "string" ? t.startDate.slice(0, 32) : "",
      endDate: typeof t.endDate === "string" ? t.endDate.slice(0, 32) : "",
      lastReading: toNonNegNumber(t.lastReading, 0),
      status: normalizeSpaceStatus(t.status),
      createdAt: ts,
      updatedAt: now,
    };
  });

  const groupedByMonth = new Map<
    string,
    Array<{ raw: V20RawInvoice; billingMonth: string }>
  >();
  let skippedInvoices = 0;

  for (const raw of backup.invoices) {
    const billingMonth = parseBillingMonth(raw.rawMonth, raw.billingMonth);
    if (!billingMonth) {
      skippedInvoices += 1;
      continue;
    }
    const list = groupedByMonth.get(billingMonth) ?? [];
    list.push({ raw, billingMonth });
    groupedByMonth.set(billingMonth, list);
  }

  const invoices: Invoice[] = [];
  const months = Array.from(groupedByMonth.keys()).sort((a, b) => b.localeCompare(a));

  for (const billingMonth of months) {
    const entries = groupedByMonth.get(billingMonth) ?? [];
    const activeSpacesCount = entries.length;

    let totalSubUnits = 0;
    let masterFixed = 0;
    let masterConsumption = 0;

    for (const { raw } of entries) {
      totalSubUnits += toNonNegNumber(raw.unitsConsumed, 0);
      masterFixed += toNonNegNumber(raw.fixedCost, 0);
      masterConsumption += toNonNegNumber(raw.unitCost, 0);
    }

    totalSubUnits = roundCurrency2(totalSubUnits);
    masterFixed = roundCurrency2(masterFixed);
    masterConsumption = roundCurrency2(masterConsumption);
    const masterTotal = roundCurrency2(masterFixed + masterConsumption);

    for (const { raw } of entries) {
      const mappedSpaceId = raw.tenantId
        ? tenantIdToSpaceId.get(raw.tenantId) ?? `${propertyId}_v20_${raw.tenantId}`
        : `${propertyId}_v20_orphan_${raw.id}`;

      const invoiceId = `${propertyId}_${billingMonth}_${mappedSpaceId}`;
      const ts =
        typeof raw.timestampMs === "number" && Number.isFinite(raw.timestampMs)
          ? raw.timestampMs
          : now;

      const isLegacyPaid = raw.status === "Paid";
      const rentPaid =
        raw.rentPaid !== undefined ? Boolean(raw.rentPaid) : isLegacyPaid;
      const electricityPaid =
        raw.electricityPaid !== undefined
          ? Boolean(raw.electricityPaid)
          : isLegacyPaid;
      const maintenancePaid =
        raw.maintenancePaid !== undefined
          ? Boolean(raw.maintenancePaid)
          : isLegacyPaid;

      const unitsConsumed = toNonNegNumber(raw.unitsConsumed, 0);
      const unitCost = roundCurrency2(toNonNegNumber(raw.unitCost, 0));
      const fixedCost = roundCurrency2(toNonNegNumber(raw.fixedCost, 0));
      const maintenance = toNonNegNumber(raw.maintenance, 500);
      const totalDue = Math.round(toNonNegNumber(raw.totalDue, unitCost + fixedCost + maintenance));
      const perUnitRate =
        toNonNegNumber(raw.perUnitRate, 0) ||
        (totalSubUnits > 0 ? masterConsumption / totalSubUnits : 0);

      invoices.push({
        id: invoiceId,
        landlordId,
        propertyId,
        spaceId: mappedSpaceId,
        billingMonth,
        shop: ((raw.tenantShop ?? "").trim() || "Unit").slice(0, 50),
        type: normalizeSpaceType(raw.tenantType),
        businessName: (
          (raw.businessName ?? "").trim() ||
          (raw.tenantName ?? "").trim() ||
          "Unknown Business"
        ).slice(0, 150),
        tenantName: ((raw.tenantName ?? "").trim() || "Tenant").slice(0, 150),
        rentAmount: toNonNegNumber(raw.rentAmount, 0),
        masterTotal,
        masterFixed,
        masterConsumption,
        activeSpacesCount,
        totalSubUnits,
        perUnitRate,
        prevReading: toNonNegNumber(raw.prevReading, 0),
        currReading: toNonNegNumber(raw.currReading, 0),
        prevReadingOverridden: false,
        unitsConsumed,
        unitCost,
        fixedCost,
        maintenance,
        totalDue,
        rentPaid,
        electricityPaid,
        maintenancePaid,
        createdAt: ts,
        updatedAt: now,
      });
    }
  }

  return {
    spaces,
    invoices,
    skippedInvoices,
    months,
  };
}
