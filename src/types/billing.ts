export type SpaceType = "Office" | "Showroom";

export type SpaceStatus = "Active" | "Vacant" | "Deleted";

export type PropertyStatus = "Active" | "Inactive";

export type PaymentStatus = "Fully Cleared" | "Partial" | "Unpaid";

export type PaymentMode = "UPI" | "Cash" | "Bank" | "Cheque";

export const PAYMENT_MODES: PaymentMode[] = ["UPI", "Cash", "Bank", "Cheque"];

export interface DeductionPreset {
  id: string;
  label: string;
  amount: number;
}

export interface SpaceDeductionRule {
  id: string;
  label: string;
  amount: number;
  active: boolean;
}

export interface CarryForwardEntry {
  sourceInvoiceId: string;
  billingMonth: string; // YYYY-MM or "manual"
  description: string;
  amount: number; // + arrears or - excess credit
}

export interface InvoiceDeductionItem {
  id: string;
  label: string;
  amount: number;
  kind: "recurring" | "one-time";
}

export interface Property {
  id: string;
  landlordId: string;
  name: string;
  address?: string;
  status?: PropertyStatus;
  maintenanceFee?: number;
  upiId?: string;
  upiPayeeName?: string;
  deductionPresets?: DeductionPreset[];
  createdAt: number;
  updatedAt: number;
}

export interface WhatsAppContact {
  name: string;
  phone: string;
}

export interface Space {
  id: string;
  landlordId: string;
  propertyId: string;
  type: SpaceType;
  shop: string;
  businessName: string;
  name: string;
  phone?: string;
  whatsappContacts?: WhatsAppContact[];
  recurringDeductions?: SpaceDeductionRule[];
  monthlyRent: number;
  startDate: string;
  endDate: string;
  lastReading: number;
  status: SpaceStatus;
  createdAt: number;
  updatedAt: number;
}

export interface SpaceInput {
  type: SpaceType;
  shop: string;
  businessName: string;
  name: string;
  phone?: string;
  whatsappContacts?: WhatsAppContact[];
  recurringDeductions?: SpaceDeductionRule[];
  monthlyRent: number;
  startDate: string;
  endDate: string;
  lastReading: number;
  status: SpaceStatus;
}

export interface Invoice {
  id: string;
  landlordId: string;
  propertyId: string;
  spaceId: string;
  billingMonth: string; // YYYY-MM
  shop: string;
  type: SpaceType;
  businessName: string;
  tenantName: string;
  rentAmount: number;
  masterTotal: number;
  masterFixed: number;
  masterConsumption: number;
  activeSpacesCount: number;
  totalSubUnits: number;
  perUnitRate: number;
  prevReading: number;
  currReading: number;
  prevReadingOverridden?: boolean;
  unitsConsumed: number;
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
  utilityPartialPaidAt?: number;
  utilityPartialPaymentMode?: PaymentMode;
  carriedForwardToMonth?: string;
  carriedForwardAmount?: number;
  totalDue: number;
  rentPaid: boolean;
  rentPaidAt?: number;
  rentPaymentMode?: PaymentMode;
  electricityPaid: boolean;
  electricityPaidAt?: number;
  electricityPaymentMode?: PaymentMode;
  maintenancePaid: boolean;
  maintenancePaidAt?: number;
  maintenancePaymentMode?: PaymentMode;
  createdAt: number;
  updatedAt: number;
}

export interface MeterReadingDraft {
  spaceId: string;
  prevReading: number;
  currReading: number;
  prevReadingOverridden: boolean;
  carryForwardBreakdown?: CarryForwardEntry[];
  deductions?: InvoiceDeductionItem[];
}

export interface MonthlyBillingDraft {
  billingMonth: string; // YYYY-MM
  masterTotal: number;
  masterFixed: number;
  readings: MeterReadingDraft[];
}

export interface CalculatedLineItem {
  spaceId: string;
  shop: string;
  type: SpaceType;
  businessName: string;
  tenantName: string;
  rentAmount: number;
  prevReading: number;
  currReading: number;
  prevReadingOverridden: boolean;
  unitsConsumed: number;
  unitCost: number;
  fixedCost: number;
  maintenance: number;
  baseUtilityTotal: number;
  carryForwardAmount: number;
  carryForwardBreakdown: CarryForwardEntry[];
  deductions: InvoiceDeductionItem[];
  deductionTotal: number;
  excessCreditGenerated: number;
  totalDue: number;
}

export interface MonthlyBillingCalculation {
  billingMonth: string;
  masterTotal: number;
  masterFixed: number;
  masterConsumption: number;
  activeSpacesCount: number;
  sharedFixedCharge: number;
  maintenanceFee: number;
  totalSubUnits: number;
  perUnitRate: number;
  items: CalculatedLineItem[];
}

export type AccessStatus = "pending" | "approved" | "rejected";

export interface AccessRequest {
  uid: string;
  email: string;
  displayName: string;
  providerId: string;
  status: AccessStatus;
  requestedAt: number;
  updatedAt: number;
  reviewedAt?: number;
  reviewedBy?: string;
  note?: string;
}

export interface UserAccessState {
  loading: boolean;
  isAdmin: boolean;
  status: AccessStatus | null;
  request: AccessRequest | null;
  error: string | null;
}

export interface DashboardMetrics {
  expectedRevenue: number;
  collected: number;
  outstanding: number;
  clearedCount: number;
  partialCount: number;
  unpaidCount: number;
}
