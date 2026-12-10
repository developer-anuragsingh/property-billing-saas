import { describe, expect, it } from "vitest";
import {
  STANDARD_MAINTENANCE_FEE,
  calculateDashboardMetrics,
  calculateMonthlyBilling,
  computeCarryForwardForSpace,
  getInvoiceCollectedAmount,
  getInvoiceRemainingUtilityDue,
  getPaymentStatus,
  groupInvoicesByMonth,
  validateMonthlyBillingDraft,
} from "../billing-math";
import type { Invoice, Space } from "@/types/billing";

const makeSpace = (overrides: Partial<Space>): Space => ({
  id: "s1",
  landlordId: "u1",
  propertyId: "p1",
  type: "Office",
  shop: "101",
  businessName: "Acme Corp",
  name: "Rahul",
  monthlyRent: 20000,
  startDate: "2025-01-01",
  endDate: "2027-12-31",
  lastReading: 1000,
  status: "Active",
  createdAt: 1,
  updatedAt: 1,
  ...overrides,
});

describe("billing-math", () => {
  it("calculates sub-meter rates, shared fixed charges, maintenance, and totalDue", () => {
    const spaces: Space[] = [
      makeSpace({ id: "s1", shop: "101", lastReading: 1000, monthlyRent: 15000 }),
      makeSpace({ id: "s2", shop: "102", lastReading: 500, monthlyRent: 25000 }),
    ];

    // masterTotal = 12000, masterFixed = 2000 -> consumption = 10000
    // sharedFixedCharge = 2000 / 2 = 1000
    // units: s1 = 1500 - 1000 = 500, s2 = 1000 - 500 = 500 -> totalSubUnits = 1000
    // perUnitRate = 10000 / 1000 = 10
    // s1 totalDue = 500 * 10 + 1000 + 500 = 6500
    const result = calculateMonthlyBilling(spaces, {
      billingMonth: "2026-11",
      masterTotal: 12000,
      masterFixed: 2000,
      readings: [
        { spaceId: "s1", prevReading: 1000, currReading: 1500, prevReadingOverridden: false },
        { spaceId: "s2", prevReading: 500, currReading: 1000, prevReadingOverridden: false },
      ],
    });

    expect(result.masterConsumption).toBe(10000);
    expect(result.sharedFixedCharge).toBe(1000);
    expect(result.maintenanceFee).toBe(STANDARD_MAINTENANCE_FEE);
    expect(result.totalSubUnits).toBe(1000);
    expect(result.perUnitRate).toBe(10);
    expect(result.items).toHaveLength(2);
    expect(result.items[0].unitCost).toBe(5000);
    expect(result.items[0].fixedCost).toBe(1000);
    expect(result.items[0].maintenance).toBe(500);
    expect(result.items[0].totalDue).toBe(6500);
    expect(result.items[0].rentAmount).toBe(15000);
  });

  it("supports faulty/replaced meter prevReading override", () => {
    const spaces: Space[] = [
      makeSpace({ id: "s1", shop: "101", lastReading: 4520 }),
      makeSpace({ id: "s2", shop: "102", lastReading: 200 }),
    ];

    const result = calculateMonthlyBilling(spaces, {
      billingMonth: "2026-11",
      masterTotal: 5500,
      masterFixed: 500,
      readings: [
        { spaceId: "s1", prevReading: 0, currReading: 200, prevReadingOverridden: true },
        { spaceId: "s2", prevReading: 200, currReading: 500, prevReadingOverridden: false },
      ],
    });

    expect(result.totalSubUnits).toBe(500);
    expect(result.perUnitRate).toBe(10);
    expect(result.items[0].prevReading).toBe(0);
    expect(result.items[0].prevReadingOverridden).toBe(true);
    expect(result.items[0].unitsConsumed).toBe(200);
    expect(result.items[0].unitCost).toBe(2000);
    expect(result.items[0].fixedCost).toBe(250);
    expect(result.items[0].totalDue).toBe(2750);
  });

  it("validates sequential months, readings, and non-zero consumption", () => {
    const spaces = [makeSpace({ id: "s1", shop: "101", lastReading: 100 })];

    const errors = validateMonthlyBillingDraft(
      spaces,
      {
        billingMonth: "2026-10",
        masterTotal: 1000,
        masterFixed: 1500,
        readings: [
          { spaceId: "s1", prevReading: 100, currReading: 80, prevReadingOverridden: false },
        ],
      },
      ["2026-10"]
    );

    expect(errors.length).toBeGreaterThanOrEqual(3);
  });

  it("derives 3-toggle PaymentStatus accurately", () => {
    expect(
      getPaymentStatus({ rentPaid: true, electricityPaid: true, maintenancePaid: true })
    ).toBe("Fully Cleared");
    expect(
      getPaymentStatus({ rentPaid: false, electricityPaid: false, maintenancePaid: false })
    ).toBe("Unpaid");
    expect(
      getPaymentStatus({ rentPaid: true, electricityPaid: false, maintenancePaid: false })
    ).toBe("Partial");
    expect(
      getPaymentStatus({ rentPaid: false, electricityPaid: true, maintenancePaid: true })
    ).toBe("Partial");
  });

  it("calculates dashboard Expected, Collected, and Outstanding without rounding drift", () => {
    const baseInvoice: Invoice = {
      id: "inv1",
      landlordId: "u1",
      propertyId: "p1",
      spaceId: "s1",
      billingMonth: "2026-11",
      shop: "101",
      type: "Office",
      businessName: "Acme",
      tenantName: "Rahul",
      rentAmount: 20000,
      masterTotal: 5000,
      masterFixed: 600,
      masterConsumption: 4400,
      activeSpacesCount: 3,
      totalSubUnits: 440,
      perUnitRate: 10,
      prevReading: 0,
      currReading: 155,
      unitsConsumed: 155,
      unitCost: 1550.4,
      fixedCost: 200.0,
      maintenance: 500,
      totalDue: 2250,
      rentPaid: false,
      electricityPaid: false,
      maintenancePaid: false,
      createdAt: 1,
      updatedAt: 1,
    };

    const invAllPaid: Invoice = {
      ...baseInvoice,
      id: "inv2",
      rentPaid: true,
      electricityPaid: true,
      maintenancePaid: true,
    };

    const invPartial: Invoice = {
      ...baseInvoice,
      id: "inv3",
      rentPaid: true,
      electricityPaid: false,
      maintenancePaid: true,
    };

    expect(getInvoiceCollectedAmount(invAllPaid)).toBe(22250);
    expect(getInvoiceCollectedAmount(invPartial)).toBe(20500);

    const metrics = calculateDashboardMetrics([invAllPaid, invPartial, baseInvoice]);
    expect(metrics.expectedRevenue).toBe(22250 * 3);
    expect(metrics.collected).toBe(22250 + 20500);
    expect(metrics.outstanding).toBe(22250 * 3 - (22250 + 20500));
    expect(metrics.clearedCount).toBe(1);
    expect(metrics.partialCount).toBe(1);
    expect(metrics.unpaidCount).toBe(1);
  });

  it("groups invoices descending by month and naturally by shop", () => {
    const makeInv = (id: string, billingMonth: string, shop: string): Invoice => ({
      id,
      landlordId: "u1",
      propertyId: "p1",
      spaceId: id,
      billingMonth,
      shop,
      type: "Office",
      businessName: "Biz",
      tenantName: "Name",
      rentAmount: 1000,
      masterTotal: 1000,
      masterFixed: 0,
      masterConsumption: 1000,
      activeSpacesCount: 1,
      totalSubUnits: 100,
      perUnitRate: 10,
      prevReading: 0,
      currReading: 100,
      unitsConsumed: 100,
      unitCost: 1000,
      fixedCost: 0,
      maintenance: 500,
      totalDue: 1500,
      rentPaid: false,
      electricityPaid: false,
      maintenancePaid: false,
      createdAt: 1,
      updatedAt: 1,
    });

    const grouped = groupInvoicesByMonth([
      makeInv("1", "2026-10", "10"),
      makeInv("2", "2026-11", "2"),
      makeInv("3", "2026-10", "2"),
    ]);

    expect(grouped.map((g) => g.billingMonth)).toEqual(["2026-11", "2026-10"]);
    expect(grouped[1].invoices.map((i) => i.shop)).toEqual(["2", "10"]);
  });

  it("applies carry-forward arrears/credits and multi-deductions without changing perUnitRate", () => {
    const spaces: Space[] = [
      makeSpace({
        id: "s1",
        shop: "101",
        lastReading: 1000,
        recurringDeductions: [
          { id: "d1", label: "Cleaning Cash Paid", amount: 500, active: true },
          { id: "d2", label: "Paused Diesel", amount: 400, active: false },
        ],
      }),
      makeSpace({ id: "s2", shop: "102", lastReading: 500 }),
    ];

    const result = calculateMonthlyBilling(spaces, {
      billingMonth: "2026-12",
      masterTotal: 12000,
      masterFixed: 2000,
      readings: [
        {
          spaceId: "s1",
          prevReading: 1000,
          currReading: 1500,
          prevReadingOverridden: false,
          carryForwardBreakdown: [
            {
              sourceInvoiceId: "p1_2026-11_s1",
              billingMonth: "2026-11",
              description: "November 2026 (Bal. after ₹5,000 paid)",
              amount: 1500,
            },
          ],
          deductions: [
            { id: "d1", label: "Cleaning Cash Paid", amount: 500, kind: "recurring" },
            { id: "o1", label: "Tap Repair", amount: 350, kind: "one-time" },
          ],
        },
        { spaceId: "s2", prevReading: 500, currReading: 1000, prevReadingOverridden: false },
      ],
    });

    expect(result.perUnitRate).toBe(10);
    // s1 base = 6500, +1500 arrears, -850 deductions => net 7150
    expect(result.items[0].baseUtilityTotal).toBe(6500);
    expect(result.items[0].carryForwardAmount).toBe(1500);
    expect(result.items[0].deductionTotal).toBe(850);
    expect(result.items[0].totalDue).toBe(7150);
    expect(result.items[0].excessCreditGenerated).toBe(0);
    // s2 stays untouched at 6500
    expect(result.items[1].totalDue).toBe(6500);
  });

  it("caps net totalDue at zero and generates excess credit for next month", () => {
    const spaces: Space[] = [makeSpace({ id: "s1", shop: "101", lastReading: 100 })];

    const dec = calculateMonthlyBilling(spaces, {
      billingMonth: "2026-12",
      masterTotal: 100,
      masterFixed: 0,
      readings: [
        {
          spaceId: "s1",
          prevReading: 100,
          currReading: 110,
          prevReadingOverridden: false,
          deductions: [{ id: "d1", label: "Large Repair", amount: 1000, kind: "one-time" }],
        },
      ],
    });

    // base = 100 + 500 maint = 600; deduction = 1000 => net = 0, excess credit = 400
    expect(dec.items[0].baseUtilityTotal).toBe(600);
    expect(dec.items[0].totalDue).toBe(0);
    expect(dec.items[0].excessCreditGenerated).toBe(400);

    const priorCreditInv: Invoice = {
      id: "p1_2026-12_s1",
      landlordId: "u1",
      propertyId: "p1",
      spaceId: "s1",
      billingMonth: "2026-12",
      shop: "101",
      type: "Office",
      businessName: "Acme",
      tenantName: "Rahul",
      rentAmount: 20000,
      masterTotal: 100,
      masterFixed: 0,
      masterConsumption: 100,
      activeSpacesCount: 1,
      totalSubUnits: 10,
      perUnitRate: 10,
      prevReading: 100,
      currReading: 110,
      unitsConsumed: 10,
      unitCost: 100,
      fixedCost: 0,
      maintenance: 500,
      baseUtilityTotal: 600,
      deductionTotal: 1000,
      excessCreditGenerated: 400,
      totalDue: 0,
      rentPaid: true,
      electricityPaid: false,
      maintenancePaid: false,
      createdAt: 1,
      updatedAt: 1,
    };

    const cfEntries = computeCarryForwardForSpace("s1", [priorCreditInv]);
    expect(cfEntries).toHaveLength(1);
    expect(cfEntries[0].amount).toBe(-400);
  });

  it("handles partial utility payments and avoids double-counting when carried forward", () => {
    const novInv: Invoice = {
      id: "p1_2026-11_s1",
      landlordId: "u1",
      propertyId: "p1",
      spaceId: "s1",
      billingMonth: "2026-11",
      shop: "101",
      type: "Office",
      businessName: "Acme",
      tenantName: "Rahul",
      rentAmount: 20000,
      masterTotal: 6000,
      masterFixed: 0,
      masterConsumption: 6000,
      activeSpacesCount: 1,
      totalSubUnits: 600,
      perUnitRate: 10,
      prevReading: 0,
      currReading: 600,
      unitsConsumed: 600,
      unitCost: 6000,
      fixedCost: 0,
      maintenance: 500,
      totalDue: 6500,
      rentPaid: true,
      electricityPaid: false,
      maintenancePaid: false,
      utilityPartialPaid: 5000,
      createdAt: 1,
      updatedAt: 1,
    };

    expect(getInvoiceRemainingUtilityDue(novInv)).toBe(1500);
    expect(getPaymentStatus(novInv)).toBe("Partial");

    const cfBeforeSettled = computeCarryForwardForSpace("s1", [novInv]);
    expect(cfBeforeSettled).toHaveLength(1);
    expect(cfBeforeSettled[0].amount).toBe(1500);

    // Once carried forward onto 2026-12, Nov outstanding settles to 0
    const novCarried: Invoice = {
      ...novInv,
      carriedForwardToMonth: "2026-12",
      carriedForwardAmount: 1500,
    };
    const decInv: Invoice = {
      ...novInv,
      id: "p1_2026-12_s1",
      billingMonth: "2026-12",
      rentPaid: false,
      utilityPartialPaid: 0,
      carryForwardAmount: 1500,
      totalDue: 8000,
    };

    const metrics = calculateDashboardMetrics([novCarried, decInv]);
    // Nov expected becomes 20000 rent + 5000 paid utility = 25000; Dec expected = 20000 + 8000 = 28000
    expect(metrics.expectedRevenue).toBe(53000);
    expect(metrics.collected).toBe(25000);
    expect(metrics.outstanding).toBe(28000);
  });
});
