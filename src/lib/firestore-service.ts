import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import {
  mapV20BackupToSaas,
  type V20BackupFile,
} from "@/lib/v20-migration";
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
  SpaceDeductionRule,
  SpaceInput,
  WhatsAppContact,
} from "@/types/billing";

export function isPropertyActive(
  property: Pick<Property, "status"> | null | undefined
): boolean {
  return Boolean(property && property.status !== "Inactive");
}

function requireDb(): Firestore {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error(
      "Firebase is not configured. Check your .env.local environment variables."
    );
  }
  return db;
}

export function subscribeProperties(
  landlordId: string,
  onData: (properties: Property[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(
    collection(db, "properties"),
    where("landlordId", "==", landlordId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Property[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Property, "id">),
      }));
      list.sort((a, b) => a.createdAt - b.createdAt);
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export function subscribeSpaces(
  landlordId: string,
  propertyId: string,
  onData: (spaces: Space[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(
    collection(db, "spaces"),
    where("landlordId", "==", landlordId),
    where("propertyId", "==", propertyId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Space[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Space, "id">),
      }));
      list.sort((a, b) =>
        a.shop.localeCompare(b.shop, undefined, { numeric: true })
      );
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export function subscribeAllLandlordSpaces(
  landlordId: string,
  onData: (spaces: Space[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(
    collection(db, "spaces"),
    where("landlordId", "==", landlordId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Space[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Space, "id">),
      }));
      list.sort((a, b) =>
        a.shop.localeCompare(b.shop, undefined, { numeric: true })
      );
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export function subscribeInvoices(
  landlordId: string,
  propertyId: string,
  onData: (invoices: Invoice[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(
    collection(db, "invoices"),
    where("landlordId", "==", landlordId),
    where("propertyId", "==", propertyId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Invoice[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Invoice, "id">),
      }));
      onData(list);
    },
    (err) => onError?.(err)
  );
}

export function subscribeAllLandlordInvoices(
  landlordId: string,
  onData: (invoices: Invoice[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const db = requireDb();
  const q = query(
    collection(db, "invoices"),
    where("landlordId", "==", landlordId)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Invoice[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Invoice, "id">),
      }));
      onData(list);
    },
    (err) => onError?.(err)
  );
}

function sanitizeDeductionPresets(
  presets?: DeductionPreset[]
): DeductionPreset[] | undefined {
  if (presets === undefined) return undefined;
  return presets
    .map((p) => ({
      id: p.id.trim().slice(0, 64),
      label: p.label.trim().slice(0, 120),
      amount: Math.max(0, Math.round(Number(p.amount) || 0)),
    }))
    .filter((p) => p.id.length > 0 && p.label.length > 0)
    .slice(0, 12);
}

function sanitizeSpaceDeductions(
  rules?: SpaceDeductionRule[]
): SpaceDeductionRule[] | undefined {
  if (rules === undefined) return undefined;
  return rules
    .map((r) => ({
      id: r.id.trim().slice(0, 64),
      label: r.label.trim().slice(0, 120),
      amount: Math.max(0, Math.round(Number(r.amount) || 0)),
      active: Boolean(r.active),
    }))
    .filter((r) => r.id.length > 0 && r.label.length > 0)
    .slice(0, 10);
}

export async function createProperty(
  landlordId: string,
  input: {
    name: string;
    address?: string;
    status?: PropertyStatus;
    maintenanceFee?: number;
    upiId?: string;
    upiPayeeName?: string;
    deductionPresets?: DeductionPreset[];
  }
): Promise<string> {
  const db = requireDb();
  const now = Date.now();
  const cleanPresets = sanitizeDeductionPresets(input.deductionPresets);
  const ref = await addDoc(collection(db, "properties"), {
    landlordId,
    name: input.name.trim(),
    address: input.address?.trim() ?? "",
    status: input.status ?? "Active",
    ...(input.maintenanceFee !== undefined && Number.isFinite(input.maintenanceFee)
      ? { maintenanceFee: Math.max(0, input.maintenanceFee) }
      : {}),
    ...(input.upiId !== undefined ? { upiId: input.upiId.trim() } : {}),
    ...(input.upiPayeeName !== undefined
      ? { upiPayeeName: input.upiPayeeName.trim() }
      : {}),
    ...(cleanPresets !== undefined ? { deductionPresets: cleanPresets } : {}),
    createdAt: now,
    updatedAt: now,
  });
  return ref.id;
}

export async function updateProperty(
  propertyId: string,
  input: {
    name: string;
    address?: string;
    status?: PropertyStatus;
    maintenanceFee?: number;
    upiId?: string;
    upiPayeeName?: string;
    deductionPresets?: DeductionPreset[];
  }
): Promise<void> {
  const db = requireDb();
  const cleanPresets = sanitizeDeductionPresets(input.deductionPresets);
  await updateDoc(doc(db, "properties", propertyId), {
    name: input.name.trim(),
    address: input.address?.trim() ?? "",
    ...(input.status !== undefined ? { status: input.status } : {}),
    ...(input.maintenanceFee !== undefined && Number.isFinite(input.maintenanceFee)
      ? { maintenanceFee: Math.max(0, input.maintenanceFee) }
      : {}),
    ...(input.upiId !== undefined ? { upiId: input.upiId.trim() } : {}),
    ...(input.upiPayeeName !== undefined
      ? { upiPayeeName: input.upiPayeeName.trim() }
      : {}),
    ...(cleanPresets !== undefined ? { deductionPresets: cleanPresets } : {}),
    updatedAt: Date.now(),
  });
}

export async function setPropertyStatus(
  propertyId: string,
  status: PropertyStatus
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, "properties", propertyId), {
    status,
    updatedAt: Date.now(),
  });
}

export async function deleteProperty(propertyId: string): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, "properties", propertyId));
}

function sanitizeWhatsAppContacts(
  contacts?: WhatsAppContact[]
): WhatsAppContact[] | undefined {
  if (contacts === undefined) return undefined;
  return contacts
    .map((c) => ({
      name: c.name.trim().slice(0, 80),
      phone: c.phone.trim().slice(0, 24),
    }))
    .filter((c) => c.name.length > 0 && c.phone.length >= 7)
    .slice(0, 6);
}

export async function createSpace(
  landlordId: string,
  propertyId: string,
  input: SpaceInput
): Promise<string> {
  const db = requireDb();
  const now = Date.now();
  const cleanContacts = sanitizeWhatsAppContacts(input.whatsappContacts);
  const cleanDeductions = sanitizeSpaceDeductions(input.recurringDeductions);
  const ref = await addDoc(collection(db, "spaces"), {
    landlordId,
    propertyId,
    ...input,
    shop: input.shop.trim(),
    businessName: input.businessName.trim(),
    name: input.name.trim(),
    phone: input.phone?.trim() ?? "",
    ...(cleanContacts !== undefined ? { whatsappContacts: cleanContacts } : {}),
    ...(cleanDeductions !== undefined ? { recurringDeductions: cleanDeductions } : {}),
    createdAt: now,
    updatedAt: now,
  });
  return ref.id;
}

export async function updateSpace(
  spaceId: string,
  input: Partial<SpaceInput>
): Promise<void> {
  const db = requireDb();
  const cleanContacts = sanitizeWhatsAppContacts(input.whatsappContacts);
  const cleanDeductions = sanitizeSpaceDeductions(input.recurringDeductions);
  await updateDoc(doc(db, "spaces", spaceId), {
    ...input,
    ...(input.shop !== undefined ? { shop: input.shop.trim() } : {}),
    ...(input.businessName !== undefined
      ? { businessName: input.businessName.trim() }
      : {}),
    ...(input.name !== undefined ? { name: input.name.trim() } : {}),
    ...(input.phone !== undefined ? { phone: input.phone.trim() } : {}),
    ...(cleanContacts !== undefined ? { whatsappContacts: cleanContacts } : {}),
    ...(cleanDeductions !== undefined ? { recurringDeductions: cleanDeductions } : {}),
    updatedAt: Date.now(),
  });
}

export async function generateMonthlyInvoicesBatch(
  landlordId: string,
  propertyId: string,
  calculation: MonthlyBillingCalculation
): Promise<void> {
  const db = requireDb();
  const batch = writeBatch(db);
  const now = Date.now();

  for (const item of calculation.items) {
    const invoiceId = `${propertyId}_${calculation.billingMonth}_${item.spaceId}`;
    const invoiceRef = doc(db, "invoices", invoiceId);

    const payload: Omit<Invoice, "id"> = {
      landlordId,
      propertyId,
      spaceId: item.spaceId,
      billingMonth: calculation.billingMonth,
      shop: item.shop,
      type: item.type,
      businessName: item.businessName,
      tenantName: item.tenantName,
      rentAmount: item.rentAmount,
      masterTotal: calculation.masterTotal,
      masterFixed: calculation.masterFixed,
      masterConsumption: calculation.masterConsumption,
      activeSpacesCount: calculation.activeSpacesCount,
      totalSubUnits: calculation.totalSubUnits,
      perUnitRate: calculation.perUnitRate,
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

    batch.set(invoiceRef, payload);
    batch.update(doc(db, "spaces", item.spaceId), {
      lastReading: item.currReading,
      updatedAt: now,
    });

    for (const cf of item.carryForwardBreakdown) {
      if (cf.sourceInvoiceId && cf.sourceInvoiceId !== "manual") {
        batch.update(doc(db, "invoices", cf.sourceInvoiceId), {
          carriedForwardToMonth: calculation.billingMonth,
          carriedForwardAmount: cf.amount,
          updatedAt: now,
        });
      }
    }
  }

  await batch.commit();
}

const PAYMENT_AUDIT_KEYS = {
  rentPaid: { paidAt: "rentPaidAt", mode: "rentPaymentMode" },
  electricityPaid: { paidAt: "electricityPaidAt", mode: "electricityPaymentMode" },
  maintenancePaid: { paidAt: "maintenancePaidAt", mode: "maintenancePaymentMode" },
} as const;

export async function toggleInvoicePayment(
  invoiceId: string,
  field: "rentPaid" | "electricityPaid" | "maintenancePaid",
  value: boolean,
  paymentMode: PaymentMode = "UPI"
): Promise<void> {
  const db = requireDb();
  const auditKeys = PAYMENT_AUDIT_KEYS[field];
  const now = Date.now();
  await updateDoc(doc(db, "invoices", invoiceId), {
    [field]: value,
    [auditKeys.paidAt]: value ? now : deleteField(),
    [auditKeys.mode]: value ? paymentMode : deleteField(),
    ...(field !== "rentPaid" && value
      ? {
          utilityPartialPaid: deleteField(),
          utilityPartialPaidAt: deleteField(),
          utilityPartialPaymentMode: deleteField(),
        }
      : {}),
    updatedAt: now,
  });
}

export async function setInvoiceUtilityPartialPaid(
  invoiceId: string,
  partialAmount: number,
  utilityTargetTotal: number,
  paymentMode: PaymentMode = "UPI"
): Promise<void> {
  const db = requireDb();
  const now = Date.now();
  const clamped = Math.max(0, Math.min(utilityTargetTotal, Math.round(partialAmount)));

  if (clamped >= utilityTargetTotal && utilityTargetTotal > 0) {
    await updateDoc(doc(db, "invoices", invoiceId), {
      electricityPaid: true,
      electricityPaidAt: now,
      electricityPaymentMode: paymentMode,
      maintenancePaid: true,
      maintenancePaidAt: now,
      maintenancePaymentMode: paymentMode,
      utilityPartialPaid: deleteField(),
      utilityPartialPaidAt: deleteField(),
      utilityPartialPaymentMode: deleteField(),
      updatedAt: now,
    });
    return;
  }

  await updateDoc(doc(db, "invoices", invoiceId), {
    electricityPaid: false,
    electricityPaidAt: deleteField(),
    electricityPaymentMode: deleteField(),
    maintenancePaid: false,
    maintenancePaidAt: deleteField(),
    maintenancePaymentMode: deleteField(),
    ...(clamped > 0
      ? {
          utilityPartialPaid: clamped,
          utilityPartialPaidAt: now,
          utilityPartialPaymentMode: paymentMode,
        }
      : {
          utilityPartialPaid: deleteField(),
          utilityPartialPaidAt: deleteField(),
          utilityPartialPaymentMode: deleteField(),
        }),
    updatedAt: now,
  });
}

export async function updateSingleInvoiceCorrection(
  invoice: Invoice,
  patch: {
    prevReading: number;
    currReading: number;
    prevReadingOverridden: boolean;
    maintenance: number;
    carryForwardBreakdown: CarryForwardEntry[];
    deductions: InvoiceDeductionItem[];
  },
  options?: { syncSpaceLastReading?: boolean }
): Promise<void> {
  const db = requireDb();
  const batch = writeBatch(db);
  const now = Date.now();

  const prevReading = Math.max(0, Number(patch.prevReading) || 0);
  const currReading = Math.max(prevReading, Number(patch.currReading) || 0);
  const unitsConsumed = Math.max(0, currReading - prevReading);
  const unitCost = Math.round(unitsConsumed * invoice.perUnitRate);
  const maintenance = Math.max(0, Math.round(Number(patch.maintenance) || 0));
  const baseUtilityTotal = Math.round(unitCost + invoice.fixedCost + maintenance);

  const carryForwardBreakdown: CarryForwardEntry[] = patch.carryForwardBreakdown
    .filter((c) => Number.isFinite(c.amount) && Math.round(c.amount) !== 0)
    .map((c) => ({
      ...c,
      amount: Math.round(c.amount),
    }));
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

  const existingPartial = Math.max(0, invoice.utilityPartialPaid ?? 0);
  const partialPatch =
    existingPartial > 0 && totalDue === 0
      ? {
          utilityPartialPaid: deleteField(),
          utilityPartialPaidAt: deleteField(),
          utilityPartialPaymentMode: deleteField(),
        }
      : existingPartial > totalDue
        ? { utilityPartialPaid: totalDue }
        : {};

  batch.update(doc(db, "invoices", invoice.id), {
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
    ...partialPatch,
    updatedAt: now,
  });

  if (options?.syncSpaceLastReading) {
    batch.update(doc(db, "spaces", invoice.spaceId), {
      lastReading: currReading,
      updatedAt: now,
    });
  }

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

  for (const prevId of prevSources) {
    if (!nextSourceMap.has(prevId)) {
      batch.update(doc(db, "invoices", prevId), {
        carriedForwardToMonth: deleteField(),
        carriedForwardAmount: deleteField(),
        updatedAt: now,
      });
    }
  }
  for (const [nextId, nextAmt] of nextSourceMap.entries()) {
    batch.update(doc(db, "invoices", nextId), {
      carriedForwardToMonth: invoice.billingMonth,
      carriedForwardAmount: nextAmt,
      updatedAt: now,
    });
  }

  await batch.commit();
}

export async function voidLatestMonthBatch(
  monthInvoices: Invoice[],
  existingSpaceIds: Set<string>,
  allPropertyInvoices: Invoice[] = []
): Promise<void> {
  const db = requireDb();
  const batch = writeBatch(db);
  const now = Date.now();
  const voidedMonth = monthInvoices[0]?.billingMonth;

  const settledSourceIds = new Set<string>();
  for (const invoice of monthInvoices) {
    batch.delete(doc(db, "invoices", invoice.id));
    if (existingSpaceIds.has(invoice.spaceId)) {
      batch.update(doc(db, "spaces", invoice.spaceId), {
        lastReading: invoice.prevReading,
        updatedAt: now,
      });
    }
    for (const cf of invoice.carryForwardBreakdown ?? []) {
      if (cf.sourceInvoiceId && cf.sourceInvoiceId !== "manual") {
        settledSourceIds.add(cf.sourceInvoiceId);
      }
    }
  }

  if (voidedMonth) {
    for (const inv of allPropertyInvoices) {
      if (inv.carriedForwardToMonth === voidedMonth) {
        settledSourceIds.add(inv.id);
      }
    }
  }

  for (const sourceId of settledSourceIds) {
    batch.update(doc(db, "invoices", sourceId), {
      carriedForwardToMonth: deleteField(),
      carriedForwardAmount: deleteField(),
      updatedAt: now,
    });
  }

  await batch.commit();
}

export async function importV20BackupBatch(
  landlordId: string,
  propertyName: string,
  propertyAddress: string,
  backup: V20BackupFile
): Promise<{
  propertyId: string;
  spacesCount: number;
  invoicesCount: number;
  skippedInvoices: number;
}> {
  const db = requireDb();
  const propertyId = await createProperty(landlordId, {
    name: propertyName,
    address: propertyAddress,
  });

  const mapped = mapV20BackupToSaas(backup, landlordId, propertyId);

  let currentBatch = writeBatch(db);
  let opCount = 0;

  const commitChunk = async () => {
    if (opCount > 0) {
      await currentBatch.commit();
      currentBatch = writeBatch(db);
      opCount = 0;
    }
  };

  for (const space of mapped.spaces) {
    const { id, ...payload } = space;
    currentBatch.set(doc(db, "spaces", id), payload);
    opCount += 1;
    if (opCount >= 400) {
      await commitChunk();
    }
  }

  for (const inv of mapped.invoices) {
    const { id, ...payload } = inv;
    currentBatch.set(doc(db, "invoices", id), payload);
    opCount += 1;
    if (opCount >= 400) {
      await commitChunk();
    }
  }

  await commitChunk();

  return {
    propertyId,
    spacesCount: mapped.spaces.length,
    invoicesCount: mapped.invoices.length,
    skippedInvoices: mapped.skippedInvoices,
  };
}
