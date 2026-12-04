export type SpaceType = "Office" | "Showroom";

export type SpaceStatus = "Active" | "Vacant" | "Deleted";

export type PropertyStatus = "Active" | "Inactive";

export type PaymentStatus = "Fully Cleared" | "Partial" | "Unpaid";

export interface Property {
  id: string;
  landlordId: string;
  name: string;
  address?: string;
  status?: PropertyStatus;
  createdAt: number;
  updatedAt: number;
}

export interface Space {
  id: string;
  landlordId: string;
  propertyId: string;
  type: SpaceType;
  shop: string;
  businessName: string;
  name: string;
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
  totalDue: number;
  rentPaid: boolean;
  electricityPaid: boolean;
  maintenancePaid: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface MeterReadingDraft {
  spaceId: string;
  prevReading: number;
  currReading: number;
  prevReadingOverridden: boolean;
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
