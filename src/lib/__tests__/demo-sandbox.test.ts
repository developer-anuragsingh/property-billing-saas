import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEMO_LANDLORD_ID,
  createInitialDemoSandboxState,
  demoCorrectSingleInvoice,
  demoSetInvoiceUtilityPartialPaid,
  demoToggleInvoicePayment,
} from "../demo-sandbox";

const ROOT = path.resolve(__dirname, "../../..");

describe("Isolated Demo Sandbox store", () => {
  it("seeds two fictional properties, multi-contact spaces, carry-forwards, partial pay & paid receipt data", () => {
    const state = createInitialDemoSandboxState(new Date(2026, 11, 10));

    expect(state.properties).toHaveLength(2);
    expect(state.properties.every((p) => p.landlordId === DEMO_LANDLORD_ID)).toBe(
      true
    );
    expect(state.properties.every((p) => (p.upiId ?? "").startsWith("demo-"))).toBe(
      true
    );

    expect(state.spaces.length).toBeGreaterThanOrEqual(6);
    expect(
      state.spaces.some((s) => (s.whatsappContacts?.length ?? 0) >= 2)
    ).toBe(true);
    expect(
      state.spaces.some((s) => (s.recurringDeductions?.length ?? 0) > 0)
    ).toBe(true);

    // Invoices include paid receipts, partial payments, and carried-forward chains
    expect(
      state.invoices.some((i) => i.electricityPaid && i.maintenancePaid)
    ).toBe(true);
    expect(
      state.invoices.some((i) => (i.utilityPartialPaid ?? 0) > 0)
    ).toBe(true);
    expect(
      state.invoices.some((i) => Boolean(i.carriedForwardToMonth))
    ).toBe(true);
    expect(
      state.invoices.some((i) => (i.carryForwardAmount ?? 0) > 0)
    ).toBe(true);
  });

  it("applies toggle, partial pay & single-invoice correction purely within sandbox state", () => {
    const initial = createInitialDemoSandboxState(new Date(2026, 11, 10));
    const target = initial.invoices.find(
      (i) => !i.electricityPaid && !i.carriedForwardToMonth && i.totalDue > 500
    );
    expect(target).toBeDefined();

    const afterToggle = demoToggleInvoicePayment(
      initial,
      target!.id,
      "electricityPaid",
      true,
      "Bank"
    );
    const toggledInv = afterToggle.invoices.find((i) => i.id === target!.id)!;
    expect(toggledInv.electricityPaid).toBe(true);
    expect(toggledInv.electricityPaymentMode).toBe("Bank");

    const afterPartial = demoSetInvoiceUtilityPartialPaid(
      afterToggle,
      target!.id,
      target!.totalDue,
      target!.totalDue,
      "Cash"
    );
    const paidInv = afterPartial.invoices.find((i) => i.id === target!.id)!;
    expect(paidInv.electricityPaid).toBe(true);
    expect(paidInv.maintenancePaid).toBe(true);
    expect(paidInv.utilityPartialPaid).toBeUndefined();

    const afterCorrection = demoCorrectSingleInvoice(
      afterPartial,
      paidInv,
      {
        prevReading: paidInv.prevReading,
        currReading: paidInv.prevReading + 200,
        prevReadingOverridden: false,
        maintenance: 600,
        carryForwardBreakdown: [],
        deductions: [{ id: "d-test", label: "Test Cash", amount: 100, kind: "one-time" }],
      },
      true
    );
    const corrected = afterCorrection.invoices.find((i) => i.id === target!.id)!;
    expect(corrected.unitsConsumed).toBe(200);
    expect(corrected.deductionTotal).toBe(100);
    // Preserves existing payment statuses on correction
    expect(corrected.electricityPaid).toBe(true);
    expect(corrected.maintenancePaid).toBe(true);
  });

  it("isolates Demo Mode in dashboard so Firestore subscriptions & Admin panel stay disabled", () => {
    const dashSrc = fs.readFileSync(
      path.join(ROOT, "src/app/dashboard/page.tsx"),
      "utf8"
    );
    expect(dashSrc).toContain('searchParams.get("demo") === "1"');
    expect(dashSrc).toContain("if (isDemoMode || !user");
    expect(dashSrc).toContain("!isDemoMode && access.isAdmin");
    expect(dashSrc).toContain("Interactive Demo Sandbox");
  });
});
