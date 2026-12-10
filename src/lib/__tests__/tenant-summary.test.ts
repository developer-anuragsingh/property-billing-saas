import { describe, expect, it } from "vitest";
import {
  buildTenantConsolidatedPendingMessage,
  buildTenantPaymentSummaries,
  buildTenantSummaryCsv,
  calculateSummaryTotals,
  filterAndSortTenantSummaries,
  getCutoffBillingMonth,
} from "../tenant-summary";
import type { Invoice, Space } from "@/types/billing";

function makeInvoice(overrides: Partial<Invoice>): Invoice {
  return {
    id: "inv-1",
    landlordId: "uid-1",
    propertyId: "prop-1",
    spaceId: "space-1",
    billingMonth: "2026-12",
    shop: "1",
    type: "Office",
    businessName: "Design Studio",
    tenantName: "Sanjeev",
    rentAmount: 20000,
    masterTotal: 5000,
    masterFixed: 500,
    masterConsumption: 4500,
    activeSpacesCount: 2,
    totalSubUnits: 500,
    perUnitRate: 9,
    prevReading: 100,
    currReading: 300,
    unitsConsumed: 200,
    unitCost: 1800,
    fixedCost: 250,
    maintenance: 500,
    totalDue: 2550,
    rentPaid: true,
    electricityPaid: true,
    maintenancePaid: false,
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

describe("tenant payment summary engine", () => {
  it("computes inclusive calendar month cutoffs across 3m, 6m, 1y, 2y, 5y, and all", () => {
    const ref = new Date(2026, 11, 5); // Dec 2026
    expect(getCutoffBillingMonth("3m", ref)).toBe("2026-10");
    expect(getCutoffBillingMonth("6m", ref)).toBe("2026-07");
    expect(getCutoffBillingMonth("1y", ref)).toBe("2026-01");
    expect(getCutoffBillingMonth("2y", ref)).toBe("2025-01");
    expect(getCutoffBillingMonth("5y", ref)).toBe("2022-01");
    expect(getCutoffBillingMonth("all", ref)).toBeNull();
  });

  it("aggregates rent, electricity, and maintenance counts and splits tenant turnovers on the same space", () => {
    const ref = new Date(2026, 11, 5);
    const invoices: Invoice[] = [
      makeInvoice({
        id: "1",
        billingMonth: "2026-12",
        tenantName: "Sanjeev",
        rentPaid: true,
        electricityPaid: false,
        maintenancePaid: true,
      }),
      makeInvoice({
        id: "2",
        billingMonth: "2026-11",
        tenantName: "Sanjeev",
        rentPaid: true,
        electricityPaid: true,
        maintenancePaid: false,
      }),
      // Older invoice outside 3m window (Sep 2026)
      makeInvoice({
        id: "3",
        billingMonth: "2026-09",
        tenantName: "Sanjeev",
        rentPaid: false,
        electricityPaid: false,
        maintenancePaid: false,
      }),
      // Previous tenant on the exact same space within 1y
      makeInvoice({
        id: "4",
        billingMonth: "2026-03",
        tenantName: "Rohan",
        rentPaid: true,
        electricityPaid: true,
        maintenancePaid: true,
      }),
    ];

    const propMap = new Map([["prop-1", "Sunrise Plaza"]]);

    const threeMo = buildTenantPaymentSummaries({
      invoices,
      propertyNamesById: propMap,
      range: "3m",
      refDate: ref,
    });
    expect(threeMo).toHaveLength(1);
    expect(threeMo[0].monthsCount).toBe(2);
    expect(threeMo[0].rent.paidCount).toBe(2);
    expect(threeMo[0].electricity.dueCount).toBe(1);
    expect(threeMo[0].electricity.dueAmount).toBe(2050); // 2550 - 500
    expect(threeMo[0].maintenance.dueCount).toBe(1);
    expect(threeMo[0].maintenance.dueAmount).toBe(500);
    expect(threeMo[0].totalDue).toBe(2550);

    const oneYear = buildTenantPaymentSummaries({
      invoices,
      propertyNamesById: propMap,
      range: "1y",
      refDate: ref,
    });
    expect(oneYear).toHaveLength(2);

    const totals = calculateSummaryTotals(threeMo);
    expect(totals.totalTenants).toBe(1);
    expect(totals.clearedTenants).toBe(0);
    expect(totals.electricity.dueAmount).toBe(2050);
  });

  it("filters by component due status and protects CSV cells from formula injection", () => {
    const ref = new Date(2026, 11, 5);
    const summaries = buildTenantPaymentSummaries({
      invoices: [
        makeInvoice({
          id: "a",
          spaceId: "s1",
          shop: "1",
          tenantName: "=HYPERLINK(\"http://evil\")",
          rentPaid: false,
          electricityPaid: true,
          maintenancePaid: true,
        }),
        makeInvoice({
          id: "b",
          spaceId: "s2",
          shop: "2",
          tenantName: "Amit",
          rentPaid: true,
          electricityPaid: false,
          maintenancePaid: true,
        }),
      ],
      propertyNamesById: new Map([["prop-1", "Sunrise Plaza"]]),
      range: "3m",
      refDate: ref,
    });

    const rentPending = filterAndSortTenantSummaries(summaries, {
      componentFilter: "rent_due",
      searchQuery: "",
      sortBy: "due_desc",
      includeArchivedSpaces: true,
    });
    expect(rentPending).toHaveLength(1);
    expect(rentPending[0].shop).toBe("1");

    const elecPending = filterAndSortTenantSummaries(summaries, {
      componentFilter: "electricity_due",
      searchQuery: "",
      sortBy: "due_desc",
      includeArchivedSpaces: true,
    });
    expect(elecPending).toHaveLength(1);
    expect(elecPending[0].shop).toBe("2");

    const csv = buildTenantSummaryCsv(summaries, "Last 3 Months");
    expect(csv).toContain("'=HYPERLINK");
  });

  it("propagates space phone number onto tenant payment summary for 1-click WhatsApp", () => {
    const ref = new Date(2026, 11, 5);
    const spacesById = new Map<string, Space>([
      [
        "space-1",
        {
          id: "space-1",
          landlordId: "uid-1",
          propertyId: "prop-1",
          type: "Office",
          shop: "1",
          businessName: "Design Studio",
          name: "Sanjeev",
          phone: "9876543210",
          whatsappContacts: [{ name: "Sanjeev", phone: "+91 98765 43210" }],
          monthlyRent: 20000,
          startDate: "",
          endDate: "",
          lastReading: 300,
          status: "Active",
          createdAt: 1000,
          updatedAt: 1000,
        },
      ],
    ]);

    const summaries = buildTenantPaymentSummaries({
      invoices: [makeInvoice({})],
      propertyNamesById: new Map([["prop-1", "Sunrise Plaza"]]),
      spacesById,
      range: "3m",
      refDate: ref,
    });

    expect(summaries).toHaveLength(1);
    expect(summaries[0].phone).toBe("9876543210");
    expect(summaries[0].whatsappContacts).toEqual([
      { name: "Sanjeev", phone: "+91 98765 43210" },
    ]);
  });

  it("defaults consolidated WhatsApp summary to Utility-Only and reveals rent only when includeRent is enabled", () => {
    const ref = new Date(2026, 11, 5);
    const summaries = buildTenantPaymentSummaries({
      invoices: [
        makeInvoice({
          id: "inv-rent-util-due",
          rentAmount: 24000,
          rentPaid: false,
          electricityPaid: false,
          maintenancePaid: false,
          totalDue: 5000,
          maintenance: 500,
        }),
      ],
      propertyNamesById: new Map([["prop-1", "Sunrise Plaza"]]),
      range: "3m",
      refDate: ref,
    });

    expect(summaries).toHaveLength(1);
    const summary = summaries[0];

    const utilityOnlyMsg = buildTenantConsolidatedPendingMessage(
      summary,
      "Last 3 Months"
    );
    expect(utilityOnlyMsg).toContain("Utility Summary (Last 3 Months)");
    expect(utilityOnlyMsg).toContain("*Total Utility Pending: ₹5,000*");
    expect(utilityOnlyMsg).not.toContain("Monthly Rent Due");
    expect(utilityOnlyMsg).not.toContain("24,000");

    const withRentMsg = buildTenantConsolidatedPendingMessage(
      summary,
      "Last 3 Months",
      { includeRent: true }
    );
    expect(withRentMsg).toContain("Payment Summary (Last 3 Months)");
    expect(withRentMsg).toContain("Monthly Rent Due (1 mo): ₹24,000");
    expect(withRentMsg).toContain("*Total Pending (Rent + Utility): ₹29,000*");
  });
});
