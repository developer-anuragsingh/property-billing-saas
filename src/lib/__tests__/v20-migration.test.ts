import { describe, expect, it } from "vitest";
import { isV20BackupFile, mapV20BackupToSaas, type V20BackupFile } from "../v20-migration";

describe("v20-migration", () => {
  it("validates backup file structure", () => {
    expect(isV20BackupFile(null)).toBe(false);
    expect(isV20BackupFile({ tenants: [] })).toBe(false);
    expect(isV20BackupFile({ tenants: [], invoices: [] })).toBe(true);
  });

  it("maps V20 tenants and string-encoded invoices into SaaS spaces and invoices", () => {
    const backup: V20BackupFile = {
      sourceProjectId: "legacy-v20-project",
      exportedAt: "2026-12-04T00:00:00.000Z",
      tenants: [
        {
          id: "t1",
          type: "Showroom",
          businessName: "Acme Retail Mart",
          name: "Anurag",
          shop: "G-1",
          lastReading: 1200,
          monthlyRent: 30000,
          startDate: "2025-01-01",
          endDate: "2027-01-01",
          status: "Active",
        },
        {
          id: "t2",
          type: "Office",
          businessName: "Tax Advisors",
          name: "Ravi",
          shop: "101",
          lastReading: 500,
          monthlyRent: 12000,
          status: "Vacant",
        },
      ],
      invoices: [
        {
          id: "inv1",
          tenantId: "t1",
          tenantType: "Showroom",
          businessName: "Acme Retail Mart",
          tenantName: "Anurag",
          tenantShop: "G-1",
          billingMonth: "November 2026",
          rawMonth: "2026-11",
          prevReading: 1000,
          currReading: 1200,
          unitsConsumed: 200,
          perUnitRate: "9.50",
          unitCost: "1900.00",
          fixedCost: "500.00",
          maintenance: 500,
          totalDue: 2900,
          rentAmount: 30000,
          status: "Paid",
        },
      ],
    };

    const result = mapV20BackupToSaas(backup, "uid-123", "prop-1", 1700000000000);

    expect(result.skippedInvoices).toBe(0);
    expect(result.months).toEqual(["2026-11"]);
    expect(result.spaces).toHaveLength(2);
    expect(result.spaces[0]).toMatchObject({
      id: "prop-1_v20_t1",
      landlordId: "uid-123",
      propertyId: "prop-1",
      type: "Showroom",
      shop: "G-1",
      monthlyRent: 30000,
      lastReading: 1200,
      status: "Active",
    });

    expect(result.invoices).toHaveLength(1);
    expect(result.invoices[0]).toMatchObject({
      id: "prop-1_2026-11_prop-1_v20_t1",
      landlordId: "uid-123",
      propertyId: "prop-1",
      spaceId: "prop-1_v20_t1",
      billingMonth: "2026-11",
      perUnitRate: 9.5,
      unitCost: 1900,
      fixedCost: 500,
      maintenance: 500,
      totalDue: 2900,
      rentAmount: 30000,
      rentPaid: true,
      electricityPaid: true,
      maintenancePaid: true,
      masterFixed: 500,
      masterConsumption: 1900,
      masterTotal: 2400,
    });
  });

  it("preserves explicit 3-toggle booleans over legacy status", () => {
    const backup: V20BackupFile = {
      sourceProjectId: "legacy-v20-project",
      exportedAt: "2026-12-04T00:00:00.000Z",
      tenants: [
        {
          id: "t1",
          name: "A",
          shop: "1",
          status: "Active",
        },
      ],
      invoices: [
        {
          id: "inv1",
          tenantId: "t1",
          rawMonth: "2026-10",
          prevReading: 0,
          currReading: 100,
          unitsConsumed: 100,
          perUnitRate: "10.00",
          unitCost: "1000.00",
          fixedCost: "200.00",
          maintenance: 500,
          totalDue: 1700,
          rentAmount: 10000,
          status: "Partial",
          rentPaid: true,
          electricityPaid: false,
          maintenancePaid: true,
        },
      ],
    };

    const result = mapV20BackupToSaas(backup, "uid-1", "prop-1", 1000);
    expect(result.invoices[0].rentPaid).toBe(true);
    expect(result.invoices[0].electricityPaid).toBe(false);
    expect(result.invoices[0].maintenancePaid).toBe(true);
  });
});
