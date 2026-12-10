import {
  formatINR,
  formatMonthLabel,
  getInvoiceCollectedAmount,
  getInvoiceExpectedTotal,
  getInvoiceRemainingUtilityDue,
  getPaymentStatus,
} from "@/lib/billing-math";
import type {
  CarryForwardEntry,
  Invoice,
  InvoiceDeductionItem,
  PaymentMode,
  WhatsAppContact,
} from "@/types/billing";

export interface PdfInvoiceData {
  id: string;
  propertyName: string;
  upiId?: string;
  upiPayeeName?: string;
  billingMonth: string;
  shop: string;
  type: Invoice["type"];
  businessName: string;
  tenantName: string;
  prevReading: number;
  currReading: number;
  unitsConsumed: number;
  perUnitRate: number;
  unitCost: number;
  fixedCost: number;
  maintenance: number;
  baseUtilityTotal?: number;
  carryForwardAmount?: number;
  carryForwardBreakdown?: CarryForwardEntry[];
  deductions?: InvoiceDeductionItem[];
  deductionTotal?: number;
  excessCreditGenerated?: number;
  utilityPartialPaid?: number;
  isUtilityPaid?: boolean;
  utilityRemainingDue?: number;
  utilityReceiptNotes?: string[];
  totalDue: number;
  createdAt: number;
}

/**
 * Strips internal rent and ledger payment fields before generating a tenant PDF.
 * Per business rules, PDFs must NEVER include monthly rent.
 */
export function toTenantPdfInvoiceData(
  invoice: Invoice,
  propertyName: string,
  upi?: { upiId?: string; upiPayeeName?: string }
): PdfInvoiceData {
  const cleanUpi = upi?.upiId?.trim() || undefined;
  const cleanPayee = upi?.upiPayeeName?.trim() || undefined;
  const utilityRemainingDue = getInvoiceRemainingUtilityDue(invoice);
  const isUtilityPaid =
    invoice.totalDue === 0
      ? true
      : (invoice.electricityPaid && invoice.maintenancePaid) ||
        utilityRemainingDue === 0;

  const utilityReceiptNotes: string[] = [];
  if (invoice.electricityPaid) {
    const audit = formatPaymentAuditLabel(
      invoice.electricityPaidAt,
      invoice.electricityPaymentMode
    );
    utilityReceiptNotes.push(
      audit ? `Electricity: Paid (${audit})` : "Electricity: Paid"
    );
  }
  if (invoice.maintenancePaid) {
    const audit = formatPaymentAuditLabel(
      invoice.maintenancePaidAt,
      invoice.maintenancePaymentMode
    );
    utilityReceiptNotes.push(
      audit ? `Maintenance: Paid (${audit})` : "Maintenance: Paid"
    );
  }
  if (
    !isUtilityPaid &&
    invoice.utilityPartialPaid !== undefined &&
    invoice.utilityPartialPaid > 0
  ) {
    const audit = formatPaymentAuditLabel(
      invoice.utilityPartialPaidAt,
      invoice.utilityPartialPaymentMode
    );
    utilityReceiptNotes.push(
      audit
        ? `Partial Utility Paid: ${formatINR(invoice.utilityPartialPaid)} (${audit})`
        : `Partial Utility Paid: ${formatINR(invoice.utilityPartialPaid)}`
    );
  }

  return {
    id: invoice.id,
    propertyName,
    ...(cleanUpi ? { upiId: cleanUpi } : {}),
    ...(cleanPayee ? { upiPayeeName: cleanPayee } : {}),
    billingMonth: invoice.billingMonth,
    shop: invoice.shop,
    type: invoice.type,
    businessName: invoice.businessName,
    tenantName: invoice.tenantName,
    prevReading: invoice.prevReading,
    currReading: invoice.currReading,
    unitsConsumed: invoice.unitsConsumed,
    perUnitRate: invoice.perUnitRate,
    unitCost: invoice.unitCost,
    fixedCost: invoice.fixedCost,
    maintenance: invoice.maintenance,
    ...(invoice.baseUtilityTotal !== undefined
      ? { baseUtilityTotal: invoice.baseUtilityTotal }
      : {}),
    ...(invoice.carryForwardAmount !== undefined
      ? { carryForwardAmount: invoice.carryForwardAmount }
      : {}),
    ...(invoice.carryForwardBreakdown && invoice.carryForwardBreakdown.length > 0
      ? { carryForwardBreakdown: invoice.carryForwardBreakdown }
      : {}),
    ...(invoice.deductions && invoice.deductions.length > 0
      ? { deductions: invoice.deductions }
      : {}),
    ...(invoice.deductionTotal !== undefined
      ? { deductionTotal: invoice.deductionTotal }
      : {}),
    ...(invoice.excessCreditGenerated !== undefined &&
    invoice.excessCreditGenerated > 0
      ? { excessCreditGenerated: invoice.excessCreditGenerated }
      : {}),
    ...(invoice.utilityPartialPaid !== undefined && invoice.utilityPartialPaid > 0
      ? { utilityPartialPaid: invoice.utilityPartialPaid }
      : {}),
    isUtilityPaid,
    utilityRemainingDue,
    ...(utilityReceiptNotes.length > 0 ? { utilityReceiptNotes } : {}),
    totalDue: invoice.totalDue,
    createdAt: invoice.createdAt,
  };
}

const UPI_VPA_RE = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/;

export function isValidUpiId(rawUpi?: string | null): boolean {
  if (!rawUpi) return false;
  return UPI_VPA_RE.test(rawUpi.trim());
}

/**
 * Builds an NPCI-compliant UPI deep link URI for scannable PDF QR codes.
 */
export function buildUpiPaymentUri(params: {
  upiId?: string | null;
  payeeName: string;
  amount: number;
  note?: string;
}): string | null {
  const pa = params.upiId?.trim() ?? "";
  if (!isValidUpiId(pa) || !Number.isFinite(params.amount) || params.amount <= 0) {
    return null;
  }
  const pn = params.payeeName.trim() || "Property Utility";
  const am = params.amount.toFixed(2);
  const tn = (params.note?.trim() || "Utility Bill").slice(0, 80);
  return `upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(pn)}&am=${encodeURIComponent(am)}&cu=INR&tn=${encodeURIComponent(tn)}`;
}

/**
 * Generates a WhatsApp-ready utility reminder message for tenants.
 * Strictly omits monthly rent, matching the PDF privacy rule.
 */
export function buildTenantUtilityReminder(
  invoice: Invoice,
  propertyName: string,
  options?: { upiId?: string; upiPayeeName?: string }
): string {
  const safe = toTenantPdfInvoiceData(invoice, propertyName, options);
  const monthLabel = formatMonthLabel(safe.billingMonth);
  const lines = [
    `*${safe.propertyName} — Utility Bill (${monthLabel})*`,
    `Space ${safe.shop} (${safe.type}) • ${safe.businessName}`,
    `Meter: ${safe.prevReading} → ${safe.currReading} (${safe.unitsConsumed} kWh)`,
    `• Energy Consumption: ${formatINR(safe.unitCost, 2)}`,
    `• Shared Facility Electricity: ${formatINR(safe.fixedCost, 2)}`,
    `• Maintenance Fee: ${formatINR(safe.maintenance)}`,
  ];

  if (safe.carryForwardBreakdown && safe.carryForwardBreakdown.length > 0) {
    for (const item of safe.carryForwardBreakdown) {
      if (item.amount === 0) continue;
      const sign = item.amount > 0 ? "+" : "-";
      lines.push(
        `• Carry-Forward (${item.description}): ${sign}${formatINR(Math.abs(item.amount))}`
      );
    }
  } else if (safe.carryForwardAmount && safe.carryForwardAmount !== 0) {
    const sign = safe.carryForwardAmount > 0 ? "+" : "-";
    lines.push(
      `• Previous Balance Adjustment: ${sign}${formatINR(Math.abs(safe.carryForwardAmount))}`
    );
  }

  if (safe.deductions && safe.deductions.length > 0) {
    for (const ded of safe.deductions) {
      if (ded.amount <= 0) continue;
      lines.push(`• Less (${ded.label}): -${formatINR(ded.amount)}`);
    }
  }

  const remainingDue = safe.utilityRemainingDue ?? getInvoiceRemainingUtilityDue(invoice);
  if (safe.isUtilityPaid && safe.totalDue > 0) {
    lines.push(`• Net Billed Utility: ${formatINR(safe.totalDue)}`);
    if (safe.utilityReceiptNotes && safe.utilityReceiptNotes.length > 0) {
      for (const note of safe.utilityReceiptNotes) {
        lines.push(`• ${note}`);
      }
    }
    lines.push(`*PAID IN FULL (Utility Receipt — ₹0 Due)*`);
  } else if ((invoice.utilityPartialPaid ?? 0) > 0 && remainingDue < safe.totalDue) {
    lines.push(`• Net Billed Utility: ${formatINR(safe.totalDue)}`);
    lines.push(`• Paid So Far: -${formatINR(invoice.utilityPartialPaid ?? 0)}`);
    lines.push(`*Remaining Utility Due: ${formatINR(remainingDue)}*`);
  } else if (remainingDue < safe.totalDue && safe.totalDue > 0) {
    lines.push(`• Net Billed Utility: ${formatINR(safe.totalDue)}`);
    lines.push(`*Remaining Utility Due: ${formatINR(remainingDue)}*`);
  } else {
    lines.push(`*Total Utility Due: ${formatINR(safe.totalDue)}*`);
  }

  if (!safe.isUtilityPaid && remainingDue > 0 && safe.upiId) {
    const payeeSuffix = safe.upiPayeeName ? ` (${safe.upiPayeeName})` : "";
    lines.push(`• Pay Utility via UPI: ${safe.upiId}${payeeSuffix}`);
  }

  if (safe.excessCreditGenerated && safe.excessCreditGenerated > 0) {
    lines.push(
      `_(Excess deduction credit ${formatINR(safe.excessCreditGenerated)} carries to next month)_`
    );
  }

  return lines.join("\n");
}

export const MAX_WHATSAPP_PHONES_PER_SPACE = 6;
export const MAX_SPACE_PHONE_FIELD_LENGTH = 160;

export interface ParsedWhatsAppPhone {
  digits: string;
  display: string;
}

export interface ResolvedWhatsAppContact extends ParsedWhatsAppPhone {
  name: string;
}

export interface PhoneValidationResult {
  valid: boolean;
  digits: string | null;
  display: string | null;
  error?: string;
}

export interface WhatsAppRecipient extends ResolvedWhatsAppContact {
  href: string;
}

/**
 * Formats E.164 WhatsApp digits into a readable display string.
 */
export function formatWhatsAppDisplay(digits: string): string {
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return `+${digits}`;
}

/**
 * Validates and normalizes an Indian or international mobile number for WhatsApp.
 */
export function validateWhatsAppPhone(
  rawPhone?: string | null
): PhoneValidationResult {
  const trimmed = rawPhone?.trim() ?? "";
  if (!trimmed) {
    return {
      valid: false,
      digits: null,
      display: null,
      error: "Mobile number is required.",
    };
  }

  if (!/^\+?[\d\s()-]+$/.test(trimmed)) {
    return {
      valid: false,
      digits: null,
      display: null,
      error: "Use digits only (spaces, +, -, and () allowed).",
    };
  }

  const hasExplicitPlus = trimmed.startsWith("+");
  let digits = trimmed.replace(/\D/g, "");
  if (!digits) {
    return {
      valid: false,
      digits: null,
      display: null,
      error: "Enter a valid mobile number.",
    };
  }

  if (!hasExplicitPlus && digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  if (!hasExplicitPlus && digits.length === 10) {
    if (!/^[6-9]\d{9}$/.test(digits)) {
      return {
        valid: false,
        digits: null,
        display: null,
        error: "Indian mobile numbers must be 10 digits starting with 6, 7, 8, or 9.",
      };
    }
    if (/^(\d)\1{9}$/.test(digits)) {
      return {
        valid: false,
        digits: null,
        display: null,
        error: "Enter a real mobile number (repeating digits are invalid).",
      };
    }
    digits = `91${digits}`;
  } else if (digits.startsWith("91")) {
    if (digits.length !== 12 || !/^91[6-9]\d{9}$/.test(digits)) {
      return {
        valid: false,
        digits: null,
        display: null,
        error: "Indian +91 numbers must have 10 digits starting with 6, 7, 8, or 9.",
      };
    }
    if (/^(\d)\1{9}$/.test(digits.slice(2))) {
      return {
        valid: false,
        digits: null,
        display: null,
        error: "Enter a real mobile number (repeating digits are invalid).",
      };
    }
  } else {
    if (digits.length < 11 || digits.length > 15 || !/^[1-9]/.test(digits)) {
      return {
        valid: false,
        digits: null,
        display: null,
        error:
          "Enter a 10-digit Indian mobile or full international number (+country code, 11–15 digits).",
      };
    }
    if (/^(\d)\1+$/.test(digits)) {
      return {
        valid: false,
        digits: null,
        display: null,
        error: "Enter a real mobile number (repeating digits are invalid).",
      };
    }
  }

  return {
    valid: true,
    digits,
    display: formatWhatsAppDisplay(digits),
  };
}

/**
 * Normalizes a single tenant phone string into WhatsApp-ready E.164 digits (without '+').
 * Defaults 10-digit Indian mobile numbers to country code 91.
 */
export function normalizeWhatsAppPhone(rawPhone?: string | null): string | null {
  const result = validateWhatsAppPhone(rawPhone);
  return result.valid ? result.digits : null;
}

/**
 * Parses one or multiple WhatsApp numbers separated by commas, semicolons, slashes, or newlines.
 * Deduplicates identical numbers while preserving input order.
 */
export function parseWhatsAppPhones(
  rawPhone?: string | null
): ParsedWhatsAppPhone[] {
  if (!rawPhone) return [];
  const tokens = rawPhone
    .split(/[,;\n/]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const parsed: ParsedWhatsAppPhone[] = [];

  for (const token of tokens) {
    const digits = normalizeWhatsAppPhone(token);
    if (!digits || seen.has(digits)) continue;
    seen.add(digits);
    parsed.push({
      digits,
      display: formatWhatsAppDisplay(digits),
    });
    if (parsed.length >= MAX_WHATSAPP_PHONES_PER_SPACE) {
      break;
    }
  }

  return parsed;
}

/**
 * Resolves named WhatsApp contacts on a space, falling back cleanly to legacy phone strings.
 */
export function resolveSpaceWhatsAppContacts(options?: {
  name?: string | null;
  phone?: string | null;
  whatsappContacts?: WhatsAppContact[] | null;
}): ResolvedWhatsAppContact[] {
  const seen = new Set<string>();
  const resolved: ResolvedWhatsAppContact[] = [];

  if (options?.whatsappContacts && options.whatsappContacts.length > 0) {
    for (const entry of options.whatsappContacts) {
      const validated = validateWhatsAppPhone(entry.phone);
      if (!validated.valid || !validated.digits || !validated.display) continue;
      if (seen.has(validated.digits)) continue;
      seen.add(validated.digits);
      const cleanName =
        entry.name?.trim() ||
        (resolved.length === 0 ? options.name?.trim() : "") ||
        `Contact ${resolved.length + 1}`;
      resolved.push({
        name: cleanName.slice(0, 80),
        digits: validated.digits,
        display: validated.display,
      });
      if (resolved.length >= MAX_WHATSAPP_PHONES_PER_SPACE) break;
    }
    if (resolved.length > 0) return resolved;
  }

  const parsed = parseWhatsAppPhones(options?.phone);
  return parsed.map((entry, idx) => ({
    name:
      idx === 0 && options?.name?.trim()
        ? options.name.trim().slice(0, 80)
        : `Contact ${idx + 1}`,
    digits: entry.digits,
    display: entry.display,
  }));
}

/**
 * Serializes a list of normalized/display numbers cleanly inside Firestore's space.phone limit.
 */
export function serializeSpacePhones(
  phones: Array<Pick<ParsedWhatsAppPhone, "display">>
): string {
  const joined: string[] = [];
  let length = 0;

  for (const phone of phones) {
    const separatorLen = joined.length > 0 ? 2 : 0;
    if (length + separatorLen + phone.display.length > MAX_SPACE_PHONE_FIELD_LENGTH) {
      break;
    }
    joined.push(phone.display);
    length += separatorLen + phone.display.length;
  }

  return joined.join(", ");
}

/**
 * Formats contacts cleanly for display in Spaces Directory.
 */
export function formatSpacePhonesSummary(
  rawPhone?: string | null,
  whatsappContacts?: WhatsAppContact[] | null
): string {
  const resolved = resolveSpaceWhatsAppContacts({
    phone: rawPhone,
    whatsappContacts,
  });
  if (resolved.length === 0) return rawPhone?.trim() ?? "";
  if (whatsappContacts && whatsappContacts.length > 0) {
    return resolved.map((c) => `${c.name} (${c.display})`).join(", ");
  }
  return resolved.map((c) => c.display).join(", ");
}

export function buildWhatsAppContactLinks(
  options:
    | {
        name?: string | null;
        phone?: string | null;
        whatsappContacts?: WhatsAppContact[] | null;
      }
    | undefined
    | null,
  message: string
): WhatsAppRecipient[] {
  const resolved = resolveSpaceWhatsAppContacts(options ?? undefined);
  if (resolved.length === 0) return [];
  const encodedMessage = encodeURIComponent(message);
  return resolved.map((entry) => ({
    ...entry,
    href: `https://wa.me/${entry.digits}?text=${encodedMessage}`,
  }));
}

export function buildWhatsAppDeepLinks(
  rawPhone: string | undefined | null,
  message: string
): WhatsAppRecipient[] {
  return buildWhatsAppContactLinks({ phone: rawPhone }, message);
}

export function buildWhatsAppDeepLink(
  rawPhone: string | undefined | null,
  message: string
): string | null {
  return buildWhatsAppDeepLinks(rawPhone, message)[0]?.href ?? null;
}

export function formatPaymentAuditDate(epochMs?: number): string | null {
  if (!epochMs || !Number.isFinite(epochMs)) return null;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
  }).format(new Date(epochMs));
}

export function formatPaymentAuditLabel(
  paidAt?: number,
  mode?: PaymentMode
): string | null {
  const datePart = formatPaymentAuditDate(paidAt);
  if (!datePart && !mode) return null;
  if (datePart && mode) return `${datePart} • ${mode}`;
  return datePart ?? mode ?? null;
}

export function formatPaymentAuditTooltip(
  label: string,
  paid: boolean,
  paidAt?: number,
  mode?: PaymentMode
): string {
  if (!paid) {
    return `Click to mark ${label} as Paid`;
  }
  if (!paidAt && !mode) {
    return `${label} marked Paid • Click to mark Pending`;
  }
  const fullDate = paidAt
    ? new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(paidAt))
    : "earlier";
  return `Paid on ${fullDate}${mode ? ` via ${mode}` : ""} • Click to mark Pending`;
}

export function escapeCsvCell(value: string | number | boolean): string {
  let str = String(value);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) on string cells
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function triggerCsvDownload(csv: string, filename: string): void {
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildMonthCsvContent(
  propertyName: string,
  billingMonth: string,
  invoices: Invoice[]
): string {
  const headers = [
    "Property",
    "Billing Month",
    "Space",
    "Type",
    "Business Name",
    "Tenant Name",
    "Prev Reading (kWh)",
    "Curr Reading (kWh)",
    "Units Consumed (kWh)",
    "Rate per Unit (INR)",
    "Energy Cost (INR)",
    "Shared Fixed Charge (INR)",
    "Maintenance Fee (INR)",
    "Prev Carry-Forward (INR)",
    "Carry-Forward Details",
    "Deductions Total (INR)",
    "Deduction Details",
    "Utility Total Due (INR)",
    "Partial Utility Paid (INR)",
    "Carried To Month",
    "Monthly Rent (INR)",
    "Expected Total (INR)",
    "Rent Paid",
    "Rent Audit",
    "Electricity Paid",
    "Electricity Audit",
    "Maintenance Paid",
    "Maintenance Audit",
    "Collected Amount (INR)",
    "Outstanding (INR)",
    "Overall Status",
  ];

  const rows = invoices.map((inv) => {
    const expected = getInvoiceExpectedTotal(inv);
    const collected = getInvoiceCollectedAmount(inv);
    const outstanding = Math.max(0, expected - collected);
    const status = getPaymentStatus(inv);
    const cfAmt = inv.carryForwardAmount ?? 0;
    const cfDetails = (inv.carryForwardBreakdown ?? [])
      .map((c) => `${c.description}: ${c.amount >= 0 ? "+" : ""}${c.amount}`)
      .join(" | ");
    const dedAmt = inv.deductionTotal ?? 0;
    const dedDetails = (inv.deductions ?? [])
      .map((d) => `${d.label} (${d.kind}): -${d.amount}`)
      .join(" | ");

    return [
      propertyName,
      billingMonth,
      inv.shop,
      inv.type,
      inv.businessName,
      inv.tenantName,
      inv.prevReading,
      inv.currReading,
      inv.unitsConsumed,
      inv.perUnitRate.toFixed(2),
      inv.unitCost.toFixed(2),
      inv.fixedCost.toFixed(2),
      inv.maintenance,
      cfAmt,
      cfDetails,
      dedAmt,
      dedDetails,
      inv.totalDue,
      inv.utilityPartialPaid ?? 0,
      inv.carriedForwardToMonth ?? "",
      inv.rentAmount,
      expected,
      inv.rentPaid ? "Yes" : "No",
      inv.rentPaid
        ? formatPaymentAuditLabel(inv.rentPaidAt, inv.rentPaymentMode) ?? "Legacy"
        : "",
      inv.electricityPaid ? "Yes" : "No",
      inv.electricityPaid
        ? formatPaymentAuditLabel(inv.electricityPaidAt, inv.electricityPaymentMode) ?? "Legacy"
        : "",
      inv.maintenancePaid ? "Yes" : "No",
      inv.maintenancePaid
        ? formatPaymentAuditLabel(inv.maintenancePaidAt, inv.maintenancePaymentMode) ?? "Legacy"
        : "",
      collected,
      outstanding,
      status,
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  const totals = invoices.reduce(
    (acc, inv) => {
      const expected = getInvoiceExpectedTotal(inv);
      const collected = getInvoiceCollectedAmount(inv);
      acc.units += inv.unitsConsumed;
      acc.cf += inv.carryForwardAmount ?? 0;
      acc.ded += inv.deductionTotal ?? 0;
      acc.utility += inv.totalDue;
      acc.rent += inv.rentAmount;
      acc.expected += expected;
      acc.collected += collected;
      return acc;
    },
    { units: 0, cf: 0, ded: 0, utility: 0, rent: 0, expected: 0, collected: 0 }
  );

  const summaryRow = [
    propertyName,
    billingMonth,
    "TOTAL",
    "",
    `${invoices.length} spaces`,
    "",
    "",
    "",
    totals.units,
    "",
    "",
    "",
    "",
    totals.cf,
    "",
    totals.ded,
    "",
    totals.utility,
    "",
    "",
    totals.rent,
    totals.expected,
    "",
    "",
    "",
    "",
    "",
    "",
    totals.collected,
    Math.max(0, totals.expected - totals.collected),
    `Summary (${formatINR(totals.collected)} / ${formatINR(totals.expected)})`,
  ]
    .map(escapeCsvCell)
    .join(",");

  return [headers.map(escapeCsvCell).join(","), ...rows, summaryRow].join("\n");
}

export function downloadMonthCsv(
  propertyName: string,
  billingMonth: string,
  invoices: Invoice[]
): void {
  const csv = buildMonthCsvContent(propertyName, billingMonth, invoices);
  const safeName = propertyName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  triggerCsvDownload(csv, `${safeName}-${billingMonth}-ledger.csv`);
}
