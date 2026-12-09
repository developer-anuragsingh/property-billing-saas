import { describe, expect, it } from "vitest";
import {
  buildLeaseRenewalWhatsAppMessage,
  buildSpaceAlerts,
  getDaysUntilIsoDate,
} from "../lease-alerts";
import type { Space } from "@/types/billing";

function makeSpace(overrides: Partial<Space>): Space {
  return {
    id: "space-1",
    landlordId: "uid-1",
    propertyId: "prop-1",
    type: "Office",
    shop: "101",
    businessName: "Apex Studio",
    name: "Rajesh",
    phone: "9876543210",
    monthlyRent: 22000,
    startDate: "2025-12-01",
    endDate: "2026-12-31",
    lastReading: 400,
    status: "Active",
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

describe("lease alerts engine", () => {
  it("computes calendar day differences cleanly without timezone drift", () => {
    const ref = new Date(2026, 11, 9, 23, 55); // Dec 9, 2026 late night local
    expect(getDaysUntilIsoDate("2026-12-09", ref)).toBe(0);
    expect(getDaysUntilIsoDate("2026-12-21", ref)).toBe(12);
    expect(getDaysUntilIsoDate("2026-12-04", ref)).toBe(-5);
    expect(getDaysUntilIsoDate("", ref)).toBeNull();
    expect(getDaysUntilIsoDate("2026-02-30", ref)).toBeNull();
  });

  it("classifies expired, expiring soon, and vacant units while ignoring Deleted spaces", () => {
    const ref = new Date(2026, 11, 9); // Dec 9, 2026
    const spaces: Space[] = [
      makeSpace({ id: "s1", shop: "101", endDate: "2026-12-04", status: "Active" }), // -5d expired
      makeSpace({ id: "s2", shop: "102", endDate: "2026-12-29", status: "Active" }), // +20d expiring
      makeSpace({ id: "s3", shop: "103", endDate: "2027-06-01", status: "Active" }), // +174d healthy
      makeSpace({ id: "s4", shop: "104", endDate: "", status: "Vacant" }), // vacant
      makeSpace({ id: "s5", shop: "105", endDate: "2026-01-01", status: "Deleted" }), // deleted -> ignored
    ];

    const summary = buildSpaceAlerts(spaces, { refDate: ref, expiringWithinDays: 60 });
    expect(summary.expired).toHaveLength(1);
    expect(summary.expired[0].space.shop).toBe("101");
    expect(summary.expired[0].daysLeft).toBe(-5);

    expect(summary.expiringSoon).toHaveLength(1);
    expect(summary.expiringSoon[0].space.shop).toBe("102");
    expect(summary.expiringSoon[0].daysLeft).toBe(20);

    expect(summary.vacant).toHaveLength(1);
    expect(summary.vacant[0].space.shop).toBe("104");

    expect(summary.totalAttentionCount).toBe(3);
  });

  it("formats WhatsApp lease renewal reminders cleanly", () => {
    const space = makeSpace({ shop: "201", endDate: "2026-12-20" });
    const msg = buildLeaseRenewalWhatsAppMessage(space, "Sunrise Plaza", 11);
    expect(msg).toContain("Sunrise Plaza");
    expect(msg).toContain("Space #201");
    expect(msg).toContain("expires in 11 days");
  });
});
