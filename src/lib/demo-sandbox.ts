import {
  calculateMonthlyBilling,
  computeCarryForwardForSpace,
} from "@/lib/billing-math";
import { mapV20BackupToSaas, type V20BackupFile } from "@/lib/v20-migration";
import type {
  CarryForwardEntry,
  DeductionPreset,
  Invoice,
  InvoiceDeductionItem,
  MonthlyBillingCalculation,
  PaymentMode,
  Property,
  PropertyStatus,
  Space,
  SpaceInput,
} from "@/types/billing";

export const DEMO_LANDLORD_ID = "demo-sandbox-user";
export const DEMO_SANDBOX_STORAGE_KEY = "propbill_demo_sandbox_v1";

export interface DemoSandboxState {
  properties: Property[];
  spaces: Space[];
  invoices: Invoice[];
}

function addDaysIso(baseDate: Date, daysOffset: number): string {
  const dt = new Date(baseDate.getTime() + daysOffset * 86_400_000);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getRecentMonths(count: number, refDate = new Date()): string[] {
  const months: string[] = [];
  for (let i = count; i >= 1; i -= 1) {
    const dt = new Date(refDate.getFullYear(), refDate.getMonth() - i, 1);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    months.push(`${y}-${m}`);
  }
  return months;
}

/**
 * Generates an isolated, 100% fictional commercial dataset showcasing every core feature:
 * multi-property ledgers, WhatsApp contacts, recurring cash deductions, partial payments,
 * carry-forward pending balances, expiring lease alert, Paid receipts, and UPI QR demo ID.
 */
export function createInitialDemoSandboxState(
  refDate = new Date()
): DemoSandboxState {
  const now = refDate.getTime();
  const prop1Id = "demo-prop-sunrise";
  const prop2Id = "demo-prop-emerald";

  const prop1Presets: DeductionPreset[] = [
    { id: "preset-clean", label: "Common Area Cleaning (Cash Paid)", amount: 500 },
    { id: "preset-watch", label: "Watchman Cash Share", amount: 700 },
    { id: "preset-gen", label: "Generator Diesel Cash", amount: 400 },
  ];

  const properties: Property[] = [
    {
      id: prop1Id,
      landlordId: DEMO_LANDLORD_ID,
      name: "Sunrise Commercial Arcade",
      address: "MG Road, Sector 14 (Demo Property)",
      status: "Active",
      maintenanceFee: 500,
      upiId: "demo-arcade@upi",
      upiPayeeName: "Sunrise Arcade Demo",
      deductionPresets: prop1Presets,
      createdAt: now - 180 * 86_400_000,
      updatedAt: now - 86_400_000,
    },
    {
      id: prop2Id,
      landlordId: DEMO_LANDLORD_ID,
      name: "Emerald Square Offices",
      address: "SG Highway Plaza (Demo Property)",
      status: "Active",
      maintenanceFee: 800,
      upiId: "demo-emerald@upi",
      upiPayeeName: "Emerald Square Demo",
      deductionPresets: [
        { id: "preset-sweep", label: "Lobby Cleaning Cash Paid", amount: 600 },
      ],
      createdAt: now - 120 * 86_400_000,
      updatedAt: now - 86_400_000,
    },
  ];

  const prop1Spaces: Space[] = [
    {
      id: "demo-sp-101",
      landlordId: DEMO_LANDLORD_ID,
      propertyId: prop1Id,
      type: "Office",
      shop: "101",
      businessName: "Ashiyana Design Studio",
      name: "Rohan Kapoor",
      phone: "+91 98765 00001, +91 98765 00002",
      whatsappContacts: [
        { name: "Rohan Kapoor", phone: "+91 98765 00001" },
        { name: "Amit (Accounts)", phone: "+91 98765 00002" },
      ],
      recurringDeductions: [
        {
          id: "rd-clean-101",
          label: "Common Area Cleaning (Cash Paid)",
          amount: 500,
          active: true,
        },
      ],
      monthlyRent: 24000,
      startDate: "2025-04-01",
      endDate: "",
      lastReading: 3890,
      status: "Active",
      createdAt: now - 175 * 86_400_000,
      updatedAt: now - 86_400_000,
    },
    {
      id: "demo-sp-g02",
      landlordId: DEMO_LANDLORD_ID,
      propertyId: prop1Id,
      type: "Showroom",
      shop: "G-02",
      businessName: "Verma Optics & Care",
      name: "Priya Verma",
      phone: "+91 98765 00003",
      whatsappContacts: [{ name: "Priya Verma", phone: "+91 98765 00003" }],
      recurringDeductions: [],
      monthlyRent: 38000,
      startDate: "2025-01-15",
      endDate: addDaysIso(refDate, 21),
      lastReading: 5120,
      status: "Active",
      createdAt: now - 175 * 86_400_000,
      updatedAt: now - 86_400_000,
    },
    {
      id: "demo-sp-203",
      landlordId: DEMO_LANDLORD_ID,
      propertyId: prop1Id,
      type: "Office",
      shop: "203",
      businessName: "Nair Legal Advisors",
      name: "Neha Nair",
      phone: "+91 98765 00004",
      whatsappContacts: [{ name: "Neha Nair", phone: "+91 98765 00004" }],
      recurringDeductions: [],
      monthlyRent: 19500,
      startDate: "2025-06-01",
      endDate: "",
      lastReading: 2210,
      status: "Active",
      createdAt: now - 175 * 86_400_000,
      updatedAt: now - 86_400_000,
    },
    {
      id: "demo-sp-g04",
      landlordId: DEMO_LANDLORD_ID,
      propertyId: prop1Id,
      type: "Showroom",
      shop: "G-04",
      businessName: "Urban Roast Bakery",
      name: "Karan Mehta",
      phone: "+91 98765 00005",
      whatsappContacts: [{ name: "Karan Mehta", phone: "+91 98765 00005" }],
      recurringDeductions: [],
      monthlyRent: 42000,
      startDate: "2025-02-01",
      endDate: "",
      lastReading: 6410,
      status: "Active",
      createdAt: now - 175 * 86_400_000,
      updatedAt: now - 86_400_000,
    },
    {
      id: "demo-sp-205",
      landlordId: DEMO_LANDLORD_ID,
      propertyId: prop1Id,
      type: "Office",
      shop: "205",
      businessName: "Vacant Studio (Ready)",
      name: "Available Unit",
      phone: "",
      whatsappContacts: [],
      recurringDeductions: [],
      monthlyRent: 16000,
      startDate: "",
      endDate: "",
      lastReading: 980,
      status: "Vacant",
      createdAt: now - 100 * 86_400_000,
      updatedAt: now - 10 * 86_400_000,
    },
  ];

  const prop2Spaces: Space[] = [
    {
      id: "demo-sp-401",
      landlordId: DEMO_LANDLORD_ID,
      propertyId: prop2Id,
      type: "Office",
      shop: "401",
      businessName: "PixelCraft Software",
      name: "Saurabh Joshi",
      phone: "+91 98765 00006",
      whatsappContacts: [{ name: "Saurabh Joshi", phone: "+91 98765 00006" }],
      recurringDeductions: [],
      monthlyRent: 32000,
      startDate: "2025-05-01",
      endDate: "",
      lastReading: 4180,
      status: "Active",
      createdAt: now - 115 * 86_400_000,
      updatedAt: now - 86_400_000,
    },
    {
      id: "demo-sp-102",
      landlordId: DEMO_LANDLORD_ID,
      propertyId: prop2Id,
      type: "Showroom",
      shop: "102",
      businessName: "Metro Wellness Clinic",
      name: "Dr. Ananya Rao",
      phone: "+91 98765 00007",
      whatsappContacts: [{ name: "Dr. Ananya Rao", phone: "+91 98765 00007" }],
      recurringDeductions: [],
      monthlyRent: 29000,
      startDate: "2025-07-01",
      endDate: "",
      lastReading: 2940,
      status: "Active",
      createdAt: now - 115 * 86_400_000,
      updatedAt: now - 86_400_000,
    },
  ];

  // Build 4 realistic months for Prop 1 + 2 months for Prop 2 using the real billing engine.
  const recent4 = getRecentMonths(4, refDate);
  const invoices: Invoice[] = [];
  const p1Active = prop1Spaces.filter((s) => s.status === "Active");
  const p1Readings: Record<string, number> = {
    "demo-sp-101": 2890,
    "demo-sp-g02": 3920,
    "demo-sp-203": 1610,
    "demo-sp-g04": 5010,
  };
  const p1MonthlyDeltas: Array<Record<string, number>> = [
    { "demo-sp-101": 240, "demo-sp-g02": 290, "demo-sp-203": 145, "demo-sp-g04": 330 },
    { "demo-sp-101": 255, "demo-sp-g02": 310, "demo-sp-203": 150, "demo-sp-g04": 355 },
    { "demo-sp-101": 250, "demo-sp-g02": 300, "demo-sp-203": 155, "demo-sp-g04": 360 },
    { "demo-sp-101": 255, "demo-sp-g02": 300, "demo-sp-203": 150, "demo-sp-g04": 355 },
  ];
  const p1MasterTotals = [14800, 15600, 15950, 16200];

  recent4.forEach((month, mIdx) => {
    const calc = calculateMonthlyBilling(
      p1Active,
      {
        billingMonth: month,
        masterTotal: p1MasterTotals[mIdx],
        masterFixed: 2400,
        readings: p1Active.map((s) => {
          const prevReading = p1Readings[s.id];
          const currReading = prevReading + p1MonthlyDeltas[mIdx][s.id];
          p1Readings[s.id] = currReading;

          const carryForwardBreakdown = computeCarryForwardForSpace(
            s.id,
            invoices.filter((inv) => inv.propertyId === prop1Id)
          );

          const recurringItems: InvoiceDeductionItem[] = (
            s.recurringDeductions ?? []
          )
            .filter((r) => r.active && r.amount > 0)
            .map((r) => ({
              id: r.id,
              label: r.label,
              amount: r.amount,
              kind: "recurring" as const,
            }));

          return {
            spaceId: s.id,
            prevReading,
            currReading,
            prevReadingOverridden: false,
            carryForwardBreakdown,
            deductions: recurringItems,
          };
        }),
      },
      500
    );

    const monthTs = now - (4 - mIdx) * 28 * 86_400_000;

    calc.items.forEach((item) => {
      const id = `${prop1Id}_${month}_${item.spaceId}`;

      // Mark source invoices carried forward cleanly
      for (const cf of item.carryForwardBreakdown) {
        if (!cf.sourceInvoiceId || cf.sourceInvoiceId === "manual") continue;
        const src = invoices.find((inv) => inv.id === cf.sourceInvoiceId);
        if (src) {
          src.carriedForwardToMonth = month;
          src.carriedForwardAmount = cf.amount;
        }
      }

      const isMonth0or1 = mIdx <= 1;
      const isMonth2 = mIdx === 2;
      const isLatest = mIdx === 3;

      let rentPaid = isMonth0or1 || isMonth2;
      let electricityPaid = isMonth0or1;
      let maintenancePaid = isMonth0or1;
      let utilityPartialPaid: number | undefined;
      let utilityPartialPaidAt: number | undefined;
      let utilityPartialPaymentMode: PaymentMode | undefined;

      if (isMonth2) {
        // Showcase carry-forward on G-04 (partial paid before closing month 2) & Paid on others
        if (item.spaceId === "demo-sp-g04") {
          rentPaid = true;
          electricityPaid = false;
          maintenancePaid = false;
          utilityPartialPaid = Math.min(3000, Math.max(0, item.totalDue - 1200));
          utilityPartialPaidAt = monthTs + 5 * 86_400_000;
          utilityPartialPaymentMode = "UPI";
        } else {
          electricityPaid = true;
          maintenancePaid = true;
        }
      } else if (isLatest) {
        // Showcase all realistic states side-by-side in latest cycle:
        // 101 -> Paid Receipt (all paid with audit stamps), G-02 -> Partial Paid, 203 -> All Pending, G-04 -> Rent Paid + CF Utility Due
        if (item.spaceId === "demo-sp-101") {
          rentPaid = true;
          electricityPaid = true;
          maintenancePaid = true;
        } else if (item.spaceId === "demo-sp-g02") {
          rentPaid = true;
          utilityPartialPaid = Math.min(2000, Math.max(0, item.totalDue - 1000));
          utilityPartialPaidAt = now - 2 * 86_400_000;
          utilityPartialPaymentMode = "UPI";
        } else if (item.spaceId === "demo-sp-g04") {
          rentPaid = true;
        }
      }

      invoices.push({
        id,
        landlordId: DEMO_LANDLORD_ID,
        propertyId: prop1Id,
        spaceId: item.spaceId,
        billingMonth: month,
        shop: item.shop,
        type: item.type,
        businessName: item.businessName,
        tenantName: item.tenantName,
        rentAmount: item.rentAmount,
        masterTotal: calc.masterTotal,
        masterFixed: calc.masterFixed,
        masterConsumption: calc.masterConsumption,
        activeSpacesCount: calc.activeSpacesCount,
        totalSubUnits: calc.totalSubUnits,
        perUnitRate: calc.perUnitRate,
        prevReading: item.prevReading,
        currReading: item.currReading,
        prevReadingOverridden: item.prevReadingOverridden,
        unitsConsumed: item.unitsConsumed,
        unitCost: item.unitCost,
        fixedCost: item.fixedCost,
        maintenance: item.maintenance,
        baseUtilityTotal: item.baseUtilityTotal,
        carryForwardAmount: item.carryForwardAmount,
        carryForwardBreakdown: item.carryForwardBreakdown,
        deductions: item.deductions,
        deductionTotal: item.deductionTotal,
        excessCreditGenerated: item.excessCreditGenerated,
        totalDue: item.totalDue,
        ...(utilityPartialPaid !== undefined
          ? {
              utilityPartialPaid,
              utilityPartialPaidAt,
              utilityPartialPaymentMode,
            }
          : {}),
        rentPaid,
        ...(rentPaid
          ? { rentPaidAt: monthTs + 3 * 86_400_000, rentPaymentMode: "Bank" as PaymentMode }
          : {}),
        electricityPaid,
        ...(electricityPaid
          ? { electricityPaidAt: monthTs + 4 * 86_400_000, electricityPaymentMode: "UPI" as PaymentMode }
          : {}),
        maintenancePaid,
        ...(maintenancePaid
          ? { maintenancePaidAt: monthTs + 4 * 86_400_000, maintenancePaymentMode: "Cash" as PaymentMode }
          : {}),
        createdAt: monthTs,
        updatedAt: monthTs,
      });
    });
  });

  // Align prop1 spaces' lastReading to latest generated reading
  for (const s of prop1Spaces) {
    if (s.status === "Active" && p1Readings[s.id] !== undefined) {
      s.lastReading = p1Readings[s.id];
    }
  }

  // Build 2 months for Prop 2 so multi-property Tenant Summary & switching works cleanly
  const recent2 = recent4.slice(-2);
  const p2Readings: Record<string, number> = {
    "demo-sp-401": 3620,
    "demo-sp-102": 2510,
  };
  const p2Deltas: Array<Record<string, number>> = [
    { "demo-sp-401": 270, "demo-sp-102": 210 },
    { "demo-sp-401": 290, "demo-sp-102": 220 },
  ];
  recent2.forEach((month, idx) => {
    const calc = calculateMonthlyBilling(
      prop2Spaces,
      {
        billingMonth: month,
        masterTotal: idx === 0 ? 7900 : 8450,
        masterFixed: 1200,
        readings: prop2Spaces.map((s) => {
          const prevReading = p2Readings[s.id];
          const currReading = prevReading + p2Deltas[idx][s.id];
          p2Readings[s.id] = currReading;
          return {
            spaceId: s.id,
            prevReading,
            currReading,
            prevReadingOverridden: false,
            carryForwardBreakdown: [],
            deductions: [],
          };
        }),
      },
      800
    );
    const monthTs = now - (2 - idx) * 28 * 86_400_000;
    for (const item of calc.items) {
      const paid = idx === 0;
      invoices.push({
        id: `${prop2Id}_${month}_${item.spaceId}`,
        landlordId: DEMO_LANDLORD_ID,
        propertyId: prop2Id,
        spaceId: item.spaceId,
        billingMonth: month,
        shop: item.shop,
        type: item.type,
        businessName: item.businessName,
        tenantName: item.tenantName,
        rentAmount: item.rentAmount,
        masterTotal: calc.masterTotal,
        masterFixed: calc.masterFixed,
        masterConsumption: calc.masterConsumption,
        activeSpacesCount: calc.activeSpacesCount,
        totalSubUnits: calc.totalSubUnits,
        perUnitRate: calc.perUnitRate,
        prevReading: item.prevReading,
        currReading: item.currReading,
        prevReadingOverridden: false,
        unitsConsumed: item.unitsConsumed,
        unitCost: item.unitCost,
        fixedCost: item.fixedCost,
        maintenance: item.maintenance,
        baseUtilityTotal: item.baseUtilityTotal,
        carryForwardAmount: 0,
        carryForwardBreakdown: [],
        deductions: [],
        deductionTotal: 0,
        excessCreditGenerated: 0,
        totalDue: item.totalDue,
        rentPaid: paid,
        ...(paid
          ? { rentPaidAt: monthTs + 2 * 86_400_000, rentPaymentMode: "Bank" as PaymentMode }
          : {}),
        electricityPaid: paid,
        ...(paid
          ? { electricityPaidAt: monthTs + 3 * 86_400_000, electricityPaymentMode: "UPI" as PaymentMode }
          : {}),
        maintenancePaid: paid,
        ...(paid
          ? { maintenancePaidAt: monthTs + 3 * 86_400_000, maintenancePaymentMode: "UPI" as PaymentMode }
          : {}),
        createdAt: monthTs,
        updatedAt: monthTs,
      });
    }
  });
  for (const s of prop2Spaces) {
    if (p2Readings[s.id] !== undefined) {
      s.lastReading = p2Readings[s.id];
    }
  }

  return {
    properties,
    spaces: [...prop1Spaces, ...prop2Spaces],
    invoices,
  };
}

export function loadDemoSandboxState(): DemoSandboxState {
  if (typeof window === "undefined") {
    return createInitialDemoSandboxState();
  }
  try {
    const raw = window.localStorage.getItem(DEMO_SANDBOX_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoSandboxState>;
      if (
        Array.isArray(parsed.properties) &&
        Array.isArray(parsed.spaces) &&
        Array.isArray(parsed.invoices)
      ) {
        return {
          properties: parsed.properties,
          spaces: parsed.spaces,
          invoices: parsed.invoices,
        };
      }
    }
  } catch {
    // Corrupted local demo state falls back cleanly to a fresh seed
  }
  const fresh = createInitialDemoSandboxState();
  saveDemoSandboxState(fresh);
  return fresh;
}

export function saveDemoSandboxState(state: DemoSandboxState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      DEMO_SANDBOX_STORAGE_KEY,
      JSON.stringify(state)
    );
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function resetDemoSandboxState(): DemoSandboxState {
  const fresh = createInitialDemoSandboxState();
  saveDemoSandboxState(fresh);
  return fresh;
}

export function demoSaveProperty(
  state: DemoSandboxState,
  editingPropertyId: string | null,
  data: {
    name: string;
    address: string;
    status: PropertyStatus;
    maintenanceFee?: number;
    upiId?: string;
    upiPayeeName?: string;
    deductionPresets?: DeductionPreset[];
  }
): { state: DemoSandboxState; createdId?: string } {
  const now = Date.now();
  if (editingPropertyId) {
    return {
      state: {
        ...state,
        properties: state.properties.map((p) =>
          p.id === editingPropertyId
            ? {
                ...p,
                name: data.name.trim(),
                address: data.address.trim(),
                status: data.status,
                maintenanceFee: data.maintenanceFee,
                upiId: data.upiId?.trim() || undefined,
                upiPayeeName: data.upiPayeeName?.trim() || undefined,
                deductionPresets: data.deductionPresets,
                updatedAt: now,
              }
            : p
        ),
      },
    };
  }

  const createdId = `demo-prop-${now}`;
  const created: Property = {
    id: createdId,
    landlordId: DEMO_LANDLORD_ID,
    name: data.name.trim(),
    address: data.address.trim(),
    status: data.status,
    maintenanceFee: data.maintenanceFee,
    upiId: data.upiId?.trim() || undefined,
    upiPayeeName: data.upiPayeeName?.trim() || undefined,
    deductionPresets: data.deductionPresets,
    createdAt: now,
    updatedAt: now,
  };
  return {
    createdId,
    state: {
      ...state,
      properties: [...state.properties, created],
    },
  };
}

export function demoSetPropertyStatus(
  state: DemoSandboxState,
  propertyId: string,
  status: PropertyStatus
): DemoSandboxState {
  const now = Date.now();
  return {
    ...state,
    properties: state.properties.map((p) =>
      p.id === propertyId ? { ...p, status, updatedAt: now } : p
    ),
  };
}

export function demoDeleteProperty(
  state: DemoSandboxState,
  propertyId: string
): DemoSandboxState {
  return {
    ...state,
    properties: state.properties.filter((p) => p.id !== propertyId),
  };
}

export function demoCreateSpace(
  state: DemoSandboxState,
  propertyId: string,
  input: SpaceInput
): DemoSandboxState {
  const now = Date.now();
  const newSpace: Space = {
    id: `demo-sp-${now}-${Math.floor(Math.random() * 1000)}`,
    landlordId: DEMO_LANDLORD_ID,
    propertyId,
    type: input.type,
    shop: input.shop.trim(),
    businessName: input.businessName.trim(),
    name: input.name.trim(),
    phone: input.phone?.trim() || undefined,
    whatsappContacts: input.whatsappContacts,
    recurringDeductions: input.recurringDeductions,
    monthlyRent: Math.max(0, Number(input.monthlyRent) || 0),
    startDate: input.startDate ?? "",
    endDate: input.endDate ?? "",
    lastReading: Math.max(0, Number(input.lastReading) || 0),
    status: input.status,
    createdAt: now,
    updatedAt: now,
  };
  return {
    ...state,
    spaces: [...state.spaces, newSpace],
  };
}

export function demoUpdateSpace(
  state: DemoSandboxState,
  spaceId: string,
  input: Partial<SpaceInput>
): DemoSandboxState {
  const now = Date.now();
  return {
    ...state,
    spaces: state.spaces.map((s) =>
      s.id === spaceId
        ? {
            ...s,
            ...(input.type !== undefined ? { type: input.type } : {}),
            ...(input.shop !== undefined ? { shop: input.shop.trim() } : {}),
            ...(input.businessName !== undefined
              ? { businessName: input.businessName.trim() }
              : {}),
            ...(input.name !== undefined ? { name: input.name.trim() } : {}),
            ...(input.phone !== undefined ? { phone: input.phone.trim() || undefined } : {}),
            ...(input.whatsappContacts !== undefined
              ? { whatsappContacts: input.whatsappContacts }
              : {}),
            ...(input.recurringDeductions !== undefined
              ? { recurringDeductions: input.recurringDeductions }
              : {}),
            ...(input.monthlyRent !== undefined
              ? { monthlyRent: Math.max(0, Number(input.monthlyRent) || 0) }
              : {}),
            ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
            ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
            ...(input.lastReading !== undefined
              ? { lastReading: Math.max(0, Number(input.lastReading) || 0) }
              : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            updatedAt: now,
          }
        : s
    ),
  };
}

export function demoGenerateMonthlyInvoices(
  state: DemoSandboxState,
  propertyId: string,
  calc: MonthlyBillingCalculation
): DemoSandboxState {
  const now = Date.now();
  const nextInvoices = [...state.invoices];
  const readingPatch = new Map<string, number>();

  for (const item of calc.items) {
    const id = `${propertyId}_${calc.billingMonth}_${item.spaceId}`;
    readingPatch.set(item.spaceId, item.currReading);

    for (const cf of item.carryForwardBreakdown) {
      if (!cf.sourceInvoiceId || cf.sourceInvoiceId === "manual") continue;
      const idx = nextInvoices.findIndex((i) => i.id === cf.sourceInvoiceId);
      if (idx >= 0) {
        nextInvoices[idx] = {
          ...nextInvoices[idx],
          carriedForwardToMonth: calc.billingMonth,
          carriedForwardAmount: cf.amount,
          updatedAt: now,
        };
      }
    }

    const created: Invoice = {
      id,
      landlordId: DEMO_LANDLORD_ID,
      propertyId,
      spaceId: item.spaceId,
      billingMonth: calc.billingMonth,
      shop: item.shop,
      type: item.type,
      businessName: item.businessName,
      tenantName: item.tenantName,
      rentAmount: item.rentAmount,
      masterTotal: calc.masterTotal,
      masterFixed: calc.masterFixed,
      masterConsumption: calc.masterConsumption,
      activeSpacesCount: calc.activeSpacesCount,
      totalSubUnits: calc.totalSubUnits,
      perUnitRate: calc.perUnitRate,
      prevReading: item.prevReading,
      currReading: item.currReading,
      prevReadingOverridden: item.prevReadingOverridden,
      unitsConsumed: item.unitsConsumed,
      unitCost: item.unitCost,
      fixedCost: item.fixedCost,
      maintenance: item.maintenance,
      baseUtilityTotal: item.baseUtilityTotal,
      carryForwardAmount: item.carryForwardAmount,
      carryForwardBreakdown: item.carryForwardBreakdown,
      deductions: item.deductions,
      deductionTotal: item.deductionTotal,
      excessCreditGenerated: item.excessCreditGenerated,
      totalDue: item.totalDue,
      rentPaid: false,
      electricityPaid: false,
      maintenancePaid: false,
      createdAt: now,
      updatedAt: now,
    };
    const existingIdx = nextInvoices.findIndex((i) => i.id === id);
    if (existingIdx >= 0) nextInvoices[existingIdx] = created;
    else nextInvoices.push(created);
  }

  return {
    ...state,
    spaces: state.spaces.map((s) =>
      readingPatch.has(s.id)
        ? { ...s, lastReading: readingPatch.get(s.id)!, updatedAt: now }
        : s
    ),
    invoices: nextInvoices,
  };
}

export function demoToggleInvoicePayment(
  state: DemoSandboxState,
  invoiceId: string,
  field: "rentPaid" | "electricityPaid" | "maintenancePaid",
  value: boolean,
  paymentMode: PaymentMode = "UPI"
): DemoSandboxState {
  const now = Date.now();
  return {
    ...state,
    invoices: state.invoices.map((inv) => {
      if (inv.id !== invoiceId) return inv;
      const updated: Invoice = { ...inv, [field]: value, updatedAt: now };
      if (field === "rentPaid") {
        if (value) {
          updated.rentPaidAt = now;
          updated.rentPaymentMode = paymentMode;
        } else {
          delete updated.rentPaidAt;
          delete updated.rentPaymentMode;
        }
      } else if (field === "electricityPaid") {
        if (value) {
          updated.electricityPaidAt = now;
          updated.electricityPaymentMode = paymentMode;
        } else {
          delete updated.electricityPaidAt;
          delete updated.electricityPaymentMode;
          delete updated.utilityPartialPaid;
          delete updated.utilityPartialPaidAt;
          delete updated.utilityPartialPaymentMode;
        }
      } else {
        if (value) {
          updated.maintenancePaidAt = now;
          updated.maintenancePaymentMode = paymentMode;
        } else {
          delete updated.maintenancePaidAt;
          delete updated.maintenancePaymentMode;
          delete updated.utilityPartialPaid;
          delete updated.utilityPartialPaidAt;
          delete updated.utilityPartialPaymentMode;
        }
      }
      return updated;
    }),
  };
}

export function demoSetInvoiceUtilityPartialPaid(
  state: DemoSandboxState,
  invoiceId: string,
  partialAmount: number,
  utilityTargetTotal: number,
  paymentMode: PaymentMode = "UPI"
): DemoSandboxState {
  const now = Date.now();
  const clamped = Math.max(
    0,
    Math.min(Math.round(partialAmount), Math.round(utilityTargetTotal))
  );
  const fullSettled = clamped > 0 && clamped >= utilityTargetTotal;

  return {
    ...state,
    invoices: state.invoices.map((inv) => {
      if (inv.id !== invoiceId) return inv;
      if (fullSettled) {
        const copy: Invoice = {
          ...inv,
          electricityPaid: true,
          electricityPaidAt: now,
          electricityPaymentMode: paymentMode,
          maintenancePaid: true,
          maintenancePaidAt: now,
          maintenancePaymentMode: paymentMode,
          updatedAt: now,
        };
        delete copy.utilityPartialPaid;
        delete copy.utilityPartialPaidAt;
        delete copy.utilityPartialPaymentMode;
        return copy;
      }

      const copy: Invoice = {
        ...inv,
        electricityPaid: false,
        maintenancePaid: false,
        updatedAt: now,
      };
      delete copy.electricityPaidAt;
      delete copy.electricityPaymentMode;
      delete copy.maintenancePaidAt;
      delete copy.maintenancePaymentMode;
      if (clamped > 0) {
        copy.utilityPartialPaid = clamped;
        copy.utilityPartialPaidAt = now;
        copy.utilityPartialPaymentMode = paymentMode;
      } else {
        delete copy.utilityPartialPaid;
        delete copy.utilityPartialPaidAt;
        delete copy.utilityPartialPaymentMode;
      }
      return copy;
    }),
  };
}

export function demoCorrectSingleInvoice(
  state: DemoSandboxState,
  invoice: Invoice,
  patch: {
    prevReading: number;
    currReading: number;
    prevReadingOverridden: boolean;
    maintenance: number;
    carryForwardBreakdown: CarryForwardEntry[];
    deductions: InvoiceDeductionItem[];
  },
  syncSpaceLastReading: boolean
): DemoSandboxState {
  const now = Date.now();
  const prevReading = Math.max(0, Number(patch.prevReading) || 0);
  const currReading = Math.max(prevReading, Number(patch.currReading) || 0);
  const unitsConsumed = Math.max(0, currReading - prevReading);
  const unitCost = Math.round(unitsConsumed * invoice.perUnitRate);
  const maintenance = Math.max(0, Math.round(Number(patch.maintenance) || 0));
  const baseUtilityTotal = Math.round(
    unitCost + invoice.fixedCost + maintenance
  );

  const carryForwardBreakdown: CarryForwardEntry[] = patch.carryForwardBreakdown
    .filter((c) => Number.isFinite(c.amount) && Math.round(c.amount) !== 0)
    .map((c) => ({ ...c, amount: Math.round(c.amount) }));
  const carryForwardAmount = carryForwardBreakdown.reduce(
    (sum, c) => sum + c.amount,
    0
  );

  const deductions: InvoiceDeductionItem[] = patch.deductions
    .filter((d) => Number.isFinite(d.amount) && Math.round(d.amount) > 0)
    .map((d) => ({
      ...d,
      label: d.label.trim().slice(0, 120) || "Deduction",
      amount: Math.round(d.amount),
    }));
  const deductionTotal = deductions.reduce((sum, d) => sum + d.amount, 0);

  const netBeforeClamp = baseUtilityTotal + carryForwardAmount - deductionTotal;
  const totalDue = Math.max(0, netBeforeClamp);
  const excessCreditGenerated = netBeforeClamp < 0 ? Math.abs(netBeforeClamp) : 0;

  const prevSources = new Set(
    (invoice.carryForwardBreakdown ?? [])
      .map((c) => c.sourceInvoiceId)
      .filter((id) => Boolean(id) && id !== "manual")
  );
  const nextSourceMap = new Map(
    carryForwardBreakdown
      .filter((c) => Boolean(c.sourceInvoiceId) && c.sourceInvoiceId !== "manual")
      .map((c) => [c.sourceInvoiceId, c.amount])
  );

  return {
    ...state,
    spaces: syncSpaceLastReading
      ? state.spaces.map((s) =>
          s.id === invoice.spaceId
            ? { ...s, lastReading: currReading, updatedAt: now }
            : s
        )
      : state.spaces,
    invoices: state.invoices.map((inv) => {
      if (inv.id === invoice.id) {
        const nextInv: Invoice = {
          ...inv,
          prevReading,
          currReading,
          prevReadingOverridden: patch.prevReadingOverridden,
          unitsConsumed,
          unitCost,
          maintenance,
          baseUtilityTotal,
          carryForwardAmount,
          carryForwardBreakdown,
          deductions,
          deductionTotal,
          excessCreditGenerated,
          totalDue,
          updatedAt: now,
        };
        if ((inv.utilityPartialPaid ?? 0) > 0 && totalDue === 0) {
          delete nextInv.utilityPartialPaid;
          delete nextInv.utilityPartialPaidAt;
          delete nextInv.utilityPartialPaymentMode;
        } else if ((inv.utilityPartialPaid ?? 0) > totalDue) {
          nextInv.utilityPartialPaid = totalDue;
        }
        return nextInv;
      }
      if (prevSources.has(inv.id) && !nextSourceMap.has(inv.id)) {
        const cleaned = { ...inv, updatedAt: now };
        delete cleaned.carriedForwardToMonth;
        delete cleaned.carriedForwardAmount;
        return cleaned;
      }
      if (nextSourceMap.has(inv.id)) {
        return {
          ...inv,
          carriedForwardToMonth: invoice.billingMonth,
          carriedForwardAmount: nextSourceMap.get(inv.id)!,
          updatedAt: now,
        };
      }
      return inv;
    }),
  };
}

export function demoVoidLatestMonth(
  state: DemoSandboxState,
  monthInvoices: Invoice[]
): DemoSandboxState {
  const now = Date.now();
  const deleteIds = new Set(monthInvoices.map((i) => i.id));
  const settledSources = new Set<string>();
  const restoreReadings = new Map<string, number>();

  for (const inv of monthInvoices) {
    restoreReadings.set(inv.spaceId, inv.prevReading);
    for (const cf of inv.carryForwardBreakdown ?? []) {
      if (cf.sourceInvoiceId && cf.sourceInvoiceId !== "manual") {
        settledSources.add(cf.sourceInvoiceId);
      }
    }
  }

  return {
    ...state,
    spaces: state.spaces.map((s) =>
      restoreReadings.has(s.id)
        ? { ...s, lastReading: restoreReadings.get(s.id)!, updatedAt: now }
        : s
    ),
    invoices: state.invoices
      .filter((inv) => !deleteIds.has(inv.id))
      .map((inv) => {
        if (!settledSources.has(inv.id)) return inv;
        const restored = { ...inv, updatedAt: now };
        delete restored.carriedForwardToMonth;
        delete restored.carriedForwardAmount;
        return restored;
      }),
  };
}

export function demoImportV20Backup(
  state: DemoSandboxState,
  propertyName: string,
  propertyAddress: string,
  backup: V20BackupFile
): {
  state: DemoSandboxState;
  propertyId: string;
  spacesCount: number;
  invoicesCount: number;
  skippedInvoices: number;
} {
  const now = Date.now();
  const propertyId = `demo-prop-import-${now}`;
  const createdProp: Property = {
    id: propertyId,
    landlordId: DEMO_LANDLORD_ID,
    name: propertyName.trim() || "Imported Property (Demo)",
    address: propertyAddress.trim(),
    status: "Active",
    createdAt: now,
    updatedAt: now,
  };

  const mapped = mapV20BackupToSaas(backup, DEMO_LANDLORD_ID, propertyId);

  return {
    propertyId,
    spacesCount: mapped.spaces.length,
    invoicesCount: mapped.invoices.length,
    skippedInvoices: mapped.skippedInvoices,
    state: {
      properties: [...state.properties, createdProp],
      spaces: [...state.spaces, ...mapped.spaces],
      invoices: [...state.invoices, ...mapped.invoices],
    },
  };
}
