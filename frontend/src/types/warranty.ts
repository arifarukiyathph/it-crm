export const warrantyStatuses = ["Active", "Expiring soon", "Expired"] as const;
export type WarrantyStatus = (typeof warrantyStatuses)[number];

export const claimStatuses = ["Open", "In progress", "Approved", "Rejected", "Resolved"] as const;
export type ClaimStatus = (typeof claimStatuses)[number];

export interface WarrantyClaim {
  id: string;
  warrantyId: string;
  date: string;
  issue: string;
  status: ClaimStatus;
  createdAt: string;
}

export interface WarrantyClaimInput {
  date: string;
  issue: string;
  status: ClaimStatus;
}

export interface WarrantyRecord {
  id: string;
  saleId: string;
  customerId: string;
  productId: string;
  quantity: number;
  warrantyMonths: number;
  startDate: string;
  endDate: string;
  createdAt: string;
}

export interface Warranty extends WarrantyRecord {
  customerName: string;
  customerExists: boolean;
  productName: string;
  productCode: string;
  productExists: boolean;
  status: WarrantyStatus;
  daysRemaining: number;
  claims: WarrantyClaim[];
  claimCount: number;
}

export interface WarrantyFilters {
  query?: string;
  customerId?: string;
  status?: WarrantyStatus | "";
}

export interface WarrantySummary {
  total: number;
  active: number;
  expiringSoon: number;
  expired: number;
  totalClaims: number;
}

export interface WarrantyService {
  list(filters?: WarrantyFilters): Promise<Warranty[]>;
  getById(id: string): Promise<Warranty>;
  getSummary(): Promise<WarrantySummary>;
  recordClaim(warrantyId: string, input: WarrantyClaimInput): Promise<Warranty>;
}
