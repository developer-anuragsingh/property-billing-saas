import { formatINR } from "@/lib/billing-math";
import type { Space } from "@/types/billing";

export const DEFAULT_EXPIRY_WINDOW_DAYS = 60;

export type LeaseAlertKind = "expired" | "expiring_soon" | "vacant";

export interface LeaseSpaceAlert {
  id: string;
  kind: LeaseAlertKind;
  space: Space;
  daysLeft: number | null;
}

export interface SpaceAlertsSummary {
  expired: LeaseSpaceAlert[];
  expiringSoon: LeaseSpaceAlert[];
  vacant: LeaseSpaceAlert[];
  all: LeaseSpaceAlert[];
  totalAttentionCount: number;
}

/**
 * Computes signed whole calendar days from `refDate` local date to an ISO `YYYY-MM-DD` string.
 * Returns null if missing or malformed.
 */
export function getDaysUntilIsoDate(
  isoDate?: string | null,
  refDate: Date = new Date()
): number | null {
  if (!isoDate) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const targetUtc = Date.UTC(year, month - 1, day);
  const verify = new Date(targetUtc);
  if (
    verify.getUTCFullYear() !== year ||
    verify.getUTCMonth() !== month - 1 ||
    verify.getUTCDate() !== day
  ) {
    return null;
  }

  const refUtc = Date.UTC(
    refDate.getFullYear(),
    refDate.getMonth(),
    refDate.getDate()
  );
  return Math.round((targetUtc - refUtc) / 86_400_000);
}

export function formatShortIsoDate(isoDate?: string | null): string {
  if (!isoDate) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Classifies active units with expired or upcoming lease end dates (<= 60d by default)
 * alongside vacant units, ignoring Deleted units.
 */
export function buildSpaceAlerts(
  spaces: Space[],
  options?: { expiringWithinDays?: number; refDate?: Date }
): SpaceAlertsSummary {
  const windowDays = options?.expiringWithinDays ?? DEFAULT_EXPIRY_WINDOW_DAYS;
  const refDate = options?.refDate ?? new Date();

  const expired: LeaseSpaceAlert[] = [];
  const expiringSoon: LeaseSpaceAlert[] = [];
  const vacant: LeaseSpaceAlert[] = [];

  for (const space of spaces) {
    if (space.status === "Deleted") continue;

    if (space.status === "Vacant") {
      vacant.push({
        id: `${space.id}-vacant`,
        kind: "vacant",
        space,
        daysLeft: null,
      });
      continue;
    }

    const daysLeft = getDaysUntilIsoDate(space.endDate, refDate);
    if (daysLeft === null) continue;

    if (daysLeft < 0) {
      expired.push({
        id: `${space.id}-expired`,
        kind: "expired",
        space,
        daysLeft,
      });
    } else if (daysLeft <= windowDays) {
      expiringSoon.push({
        id: `${space.id}-expiring`,
        kind: "expiring_soon",
        space,
        daysLeft,
      });
    }
  }

  expired.sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  expiringSoon.sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  vacant.sort((a, b) =>
    a.space.shop.localeCompare(b.space.shop, undefined, { numeric: true })
  );

  const all = [...expired, ...expiringSoon, ...vacant];
  return {
    expired,
    expiringSoon,
    vacant,
    all,
    totalAttentionCount: all.length,
  };
}

export function buildLeaseRenewalWhatsAppMessage(
  space: Space,
  propertyName: string,
  daysLeft: number | null
): string {
  const endText = formatShortIsoDate(space.endDate);
  const statusLine =
    daysLeft === null
      ? `Lease end date: ${endText}`
      : daysLeft < 0
        ? `Your lease expired ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? "" : "s"} ago (${endText}).`
        : daysLeft === 0
          ? `Your lease ends today (${endText}).`
          : `Your lease expires in ${daysLeft} day${daysLeft === 1 ? "" : "s"} (${endText}).`;

  return [
    `*${propertyName} — Lease Renewal Notice*`,
    `Space #${space.shop} (${space.type}) • ${space.businessName}`,
    `Dear ${space.name}, ${statusLine}`,
    `Current Monthly Rent Reference: ${formatINR(space.monthlyRent)}`,
    `Please contact management to confirm renewal terms.`,
  ].join("\n");
}
