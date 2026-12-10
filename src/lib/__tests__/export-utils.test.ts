import { describe, expect, it } from "vitest";
import {
  buildMonthCsvContent,
  buildTenantUtilityReminder,
  buildUpiPaymentUri,
  buildWhatsAppContactLinks,
  buildWhatsAppDeepLink,
  buildWhatsAppDeepLinks,
  formatPaymentAuditLabel,
  formatPaymentAuditTooltip,
  formatSpacePhonesSummary,
  isValidUpiId,
  normalizeWhatsAppPhone,
  parseWhatsAppPhones,
  resolveSpaceWhatsAppContacts,
  serializeSpacePhones,
  toTenantPdfInvoiceData,
  validateWhatsAppPhone,
} from "../export-utils";
import type { Invoice } from "@/types/billing";

const sampleInvoice: Invoice = {
  id: "prop1_2026-11_space1",
  landlordId: "landlord-1",
  propertyId: "prop1",
  spaceId: "space1",
  billingMonth: "2026-11",
  shop: "101",
  type: "Showroom",
  businessName: "Apex, Electronics & Co.",
  tenantName: "Suresh",
  rentAmount: 45000,
  masterTotal: 15000,
  masterFixed: 2000,
  masterConsumption: 13000,
  activeSpacesCount: 2,
  totalSubUnits: 1300,
  perUnitRate: 10,
  prevReading: 200,
  currReading: 700,
  unitsConsumed: 500,
  unitCost: 5000,
  fixedCost: 1000,
  maintenance: 500,
  totalDue: 6500,
  rentPaid: true,
  electricityPaid: false,
  maintenancePaid: true,
  createdAt: 1700000000000,
  updatedAt: 1700000000000,
};

describe("export-utils", () => {
  it("never exposes rentAmount or internal ledger payment toggles in PDF data", () => {
    const pdfData = toTenantPdfInvoiceData(sampleInvoice, "Sunrise Plaza");

    expect("rentAmount" in pdfData).toBe(false);
    expect("rentPaid" in pdfData).toBe(false);
    expect("electricityPaid" in pdfData).toBe(false);
    expect("maintenancePaid" in pdfData).toBe(false);
    expect(pdfData.totalDue).toBe(6500);
    expect(pdfData.unitCost).toBe(5000);
    expect(pdfData.fixedCost).toBe(1000);
    expect(pdfData.maintenance).toBe(500);
  });

  it("generates accountant CSV containing rent, utilities, and escaped values", () => {
    const csv = buildMonthCsvContent("Sunrise Plaza", "2026-11", [sampleInvoice]);

    expect(csv).toContain("Monthly Rent (INR)");
    expect(csv).toContain('"Apex, Electronics & Co."');
    expect(csv).toContain(",45000,");
    expect(csv).toContain(",6500,");
    expect(csv).toContain(",Partial");
  });

  it("builds WhatsApp reminder text without monthly rent", () => {
    const reminder = buildTenantUtilityReminder(sampleInvoice, "Sunrise Plaza");

    expect(reminder).toContain("Sunrise Plaza");
    expect(reminder).toContain("6,500");
    expect(reminder).not.toContain("45000");
    expect(reminder).not.toContain("45,000");
    expect(reminder).not.toMatch(/\bRent\b/i);
  });

  it("neutralizes spreadsheet formula injection in CSV export", () => {
    const malicious: Invoice = {
      ...sampleInvoice,
      businessName: "=CMD|'/C calc'!A0",
      tenantName: "+SUM(A1:A2)",
    };
    const csv = buildMonthCsvContent("Sunrise Plaza", "2026-11", [malicious]);

    expect(csv).toContain("'=CMD|'/C calc'!A0");
    expect(csv).toContain("'+SUM(A1:A2)");
  });

  it("normalizes Indian and international phone numbers for WhatsApp deep links", () => {
    expect(normalizeWhatsAppPhone("9876543210")).toBe("919876543210");
    expect(normalizeWhatsAppPhone("098765 43210")).toBe("919876543210");
    expect(normalizeWhatsAppPhone("+91 98765-43210")).toBe("919876543210");
    expect(normalizeWhatsAppPhone("+1 (415) 555-2671")).toBe("14155552671");
    expect(normalizeWhatsAppPhone("12345")).toBeNull();
    expect(normalizeWhatsAppPhone("")).toBeNull();

    const link = buildWhatsAppDeepLink("9876543210", "Due: ₹6,500");
    expect(link).toContain("https://wa.me/919876543210?text=");
    expect(buildWhatsAppDeepLink("", "Due: ₹6,500")).toBeNull();
  });

  it("parses, deduplicates, formats, and caps multiple WhatsApp numbers per tenant", () => {
    const parsed = parseWhatsAppPhones(
      "9876543210, +91 98765-43210; 09811122233 / +1 415 555 2671"
    );
    expect(parsed).toEqual([
      { digits: "919876543210", display: "+91 98765 43210" },
      { digits: "919811122233", display: "+91 98111 22233" },
      { digits: "14155552671", display: "+14155552671" },
    ]);

    const serialized = serializeSpacePhones(parsed);
    expect(serialized).toBe("+91 98765 43210, +91 98111 22233, +14155552671");
    expect(formatSpacePhonesSummary("9876543210, 9811122233")).toBe(
      "+91 98765 43210, +91 98111 22233"
    );

    const links = buildWhatsAppDeepLinks("9876543210, 9811122233", "Due: ₹6,500");
    expect(links).toHaveLength(2);
    expect(links[0].href).toContain("https://wa.me/919876543210?text=");
    expect(links[1].href).toContain("https://wa.me/919811122233?text=");

    const sevenNumbers = [
      "9876500001",
      "9876500002",
      "9876500003",
      "9876500004",
      "9876500005",
      "9876500006",
      "9876500007",
    ].join(", ");
    expect(parseWhatsAppPhones(sevenNumbers)).toHaveLength(6);
  });

  it("enforces strict mobile number validation and resolves named WhatsApp contacts", () => {
    expect(validateWhatsAppPhone("9876543210").valid).toBe(true);
    expect(validateWhatsAppPhone("+91 98765 43210").valid).toBe(true);
    expect(validateWhatsAppPhone("1234567890").valid).toBe(false);
    expect(validateWhatsAppPhone("5123456789").valid).toBe(false);
    expect(validateWhatsAppPhone("9999999999").valid).toBe(false);
    expect(validateWhatsAppPhone("98765abcde").valid).toBe(false);
    expect(validateWhatsAppPhone("98765").valid).toBe(false);

    const contacts = [
      { name: "Rajesh Verma", phone: "9876543210" },
      { name: "Amit (Accountant)", phone: "9811122233" },
    ];
    const resolved = resolveSpaceWhatsAppContacts({
      name: "Fallback",
      phone: "9876543210",
      whatsappContacts: contacts,
    });
    expect(resolved).toEqual([
      { name: "Rajesh Verma", digits: "919876543210", display: "+91 98765 43210" },
      { name: "Amit (Accountant)", digits: "919811122233", display: "+91 98111 22233" },
    ]);

    expect(formatSpacePhonesSummary("9876543210", contacts)).toBe(
      "Rajesh Verma (+91 98765 43210), Amit (Accountant) (+91 98111 22233)"
    );

    const links = buildWhatsAppContactLinks(
      { whatsappContacts: contacts },
      "Due: ₹6,500"
    );
    expect(links).toHaveLength(2);
    expect(links[0].name).toBe("Rajesh Verma");
    expect(links[1].name).toBe("Amit (Accountant)");
  });

  it("formats payment audit labels, tooltips, and includes audit columns in CSV", () => {
    const ts = new Date("2026-12-09T10:30:00Z").getTime();
    const label = formatPaymentAuditLabel(ts, "UPI");
    expect(label).toContain("UPI");

    expect(formatPaymentAuditTooltip("Rent", false)).toContain("mark Rent as Paid");
    expect(formatPaymentAuditTooltip("Rent", true, ts, "Bank")).toContain("via Bank");

    const auditedInvoice: Invoice = {
      ...sampleInvoice,
      rentPaidAt: ts,
      rentPaymentMode: "UPI",
    };
    const csv = buildMonthCsvContent("Sunrise Plaza", "2026-11", [auditedInvoice]);
    expect(csv).toContain("Rent Audit");
    expect(csv).toContain("UPI");
  });

  it("validates UPI IDs and builds NPCI UPI QR payment URIs strictly for utility totalDue", () => {
    expect(isValidUpiId("landlord@okaxis")).toBe(true);
    expect(isValidUpiId("9876543210@ybl")).toBe(true);
    expect(isValidUpiId("invalid-upi")).toBe(false);
    expect(isValidUpiId("bad@x")).toBe(false);

    const uri = buildUpiPaymentUri({
      upiId: "landlord@okaxis",
      payeeName: "Sunrise Plaza",
      amount: 6500,
      note: "Space #101 2026-11 Utility",
    });
    expect(uri).toContain("upi://pay?");
    expect(uri).toContain("pa=landlord%40okaxis");
    expect(uri).toContain("am=6500.00");
    expect(uri).toContain("cu=INR");

    expect(
      buildUpiPaymentUri({ upiId: "", payeeName: "Sunrise", amount: 6500 })
    ).toBeNull();
    expect(
      buildUpiPaymentUri({ upiId: "landlord@okaxis", payeeName: "Sunrise", amount: 0 })
    ).toBeNull();

    const pdfWithUpi = toTenantPdfInvoiceData(sampleInvoice, "Sunrise Plaza", {
      upiId: " landlord@okaxis ",
      upiPayeeName: " Sunrise Complex ",
    });
    expect(pdfWithUpi.upiId).toBe("landlord@okaxis");
    expect(pdfWithUpi.upiPayeeName).toBe("Sunrise Complex");
    expect("rentAmount" in pdfWithUpi).toBe(false);
  });

  it("includes carry-forward breakup, multi-deductions, and partial payment in WhatsApp, PDF data, and CSV without leaking rent", () => {
    const adjustedInv: Invoice = {
      ...sampleInvoice,
      baseUtilityTotal: 6500,
      carryForwardAmount: 1500,
      carryForwardBreakdown: [
        {
          sourceInvoiceId: "prop1_2026-10_space1",
          billingMonth: "2026-10",
          description: "October 2026 (Bal. after ₹5,000 paid)",
          amount: 1500,
        },
      ],
      deductions: [
        { id: "d1", label: "Common Area Cleaning (Cash Paid)", amount: 500, kind: "recurring" },
        { id: "o1", label: "Tap Repair", amount: 300, kind: "one-time" },
      ],
      deductionTotal: 800,
      totalDue: 7200,
      utilityPartialPaid: 4000,
    };

    const wa = buildTenantUtilityReminder(adjustedInv, "Sunrise Plaza");
    expect(wa).toContain("Carry-Forward (October 2026");
    expect(wa).toContain("+₹1,500");
    expect(wa).toContain("Less (Common Area Cleaning (Cash Paid)): -₹500");
    expect(wa).toContain("Less (Tap Repair): -₹300");
    expect(wa).toContain("Paid So Far: -₹4,000");
    expect(wa).toContain("Remaining Utility Due: ₹3,200");
    expect(wa).not.toContain("45,000");

    const pdfData = toTenantPdfInvoiceData(adjustedInv, "Sunrise Plaza");
    expect(pdfData.carryForwardBreakdown).toHaveLength(1);
    expect(pdfData.deductions).toHaveLength(2);
    expect(pdfData.utilityPartialPaid).toBe(4000);
    expect("rentAmount" in pdfData).toBe(false);

    const csv = buildMonthCsvContent("Sunrise Plaza", "2026-11", [adjustedInv]);
    expect(csv).toContain("Prev Carry-Forward (INR)");
    expect(csv).toContain("Deductions Total (INR)");
    expect(csv).toContain("Common Area Cleaning (Cash Paid)");
    expect(csv).toContain("Partial Utility Paid (INR)");
  });

  it("outputs PAID RECEIPT audit fields with zero due and no rent leak when utility is fully paid", () => {
    const ts = new Date("2026-12-09T10:30:00Z").getTime();
    const paidUtilityInv: Invoice = {
      ...sampleInvoice,
      electricityPaid: true,
      electricityPaidAt: ts,
      electricityPaymentMode: "UPI",
      maintenancePaid: true,
      maintenancePaidAt: ts,
      maintenancePaymentMode: "Cash",
    };

    const pdfReceipt = toTenantPdfInvoiceData(paidUtilityInv, "Sunrise Plaza", {
      upiId: "landlord@okaxis",
    });
    expect(pdfReceipt.isUtilityPaid).toBe(true);
    expect(pdfReceipt.utilityRemainingDue).toBe(0);
    expect(pdfReceipt.utilityReceiptNotes).toHaveLength(2);
    expect(pdfReceipt.utilityReceiptNotes?.[0]).toContain("Electricity: Paid");
    expect(pdfReceipt.utilityReceiptNotes?.[0]).toContain("UPI");
    expect(pdfReceipt.utilityReceiptNotes?.[1]).toContain("Maintenance: Paid");
    expect(pdfReceipt.utilityReceiptNotes?.[1]).toContain("Cash");
    expect("rentAmount" in pdfReceipt).toBe(false);
    expect("electricityPaid" in pdfReceipt).toBe(false);
    expect("maintenancePaid" in pdfReceipt).toBe(false);

    const waReceipt = buildTenantUtilityReminder(paidUtilityInv, "Sunrise Plaza", {
      upiId: "landlord@okaxis",
      upiPayeeName: "Sunrise Complex",
    });
    expect(waReceipt).toContain("PAID IN FULL (Utility Receipt — ₹0 Due)");
    expect(waReceipt).toContain("Electricity: Paid");
    expect(waReceipt).toContain("Maintenance: Paid");
    expect(waReceipt).not.toContain("Pay Utility via UPI");
    expect(waReceipt).not.toContain("45,000");

    const waUnpaidWithUpi = buildTenantUtilityReminder(sampleInvoice, "Sunrise Plaza", {
      upiId: "landlord@okaxis",
      upiPayeeName: "Sunrise Complex",
    });
    expect(waUnpaidWithUpi).toContain("Pay Utility via UPI: landlord@okaxis (Sunrise Complex)");
    expect(waUnpaidWithUpi).not.toContain("45,000");
  });
});
