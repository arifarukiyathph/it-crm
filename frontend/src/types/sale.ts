import type { GstPercentage } from "./product";

export const saleStatuses = ["Pending", "Completed", "Cancelled"] as const;
export type SaleStatus = (typeof saleStatuses)[number];

export interface SaleItemInput {
  productId: string;
  quantity: number;
  sellingPrice: number;
}

export interface SaleItemRecord extends SaleItemInput {
  gstPercent: GstPercentage;
  lineSubtotal: number;
  lineGst: number;
  lineTotal: number;
}

export interface SaleItem extends SaleItemRecord {
  productName: string;
  productCode: string;
  productExists: boolean;
}

export interface SaleRecord {
  id: string;
  customerId: string;
  sourceQuotationId?: string;
  date: string;
  items: SaleItemRecord[];
  subtotal: number;
  discount: number;
  taxableAmount: number;
  gstTotal: number;
  total: number;
  status: SaleStatus;
  stockApplied: boolean;
  stockAppliedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Sale extends Omit<SaleRecord, "items"> {
  customerName: string;
  customerCompany: string;
  customerExists: boolean;
  items: SaleItem[];
}

export interface SaleInput {
  customerId: string;
  sourceQuotationId?: string;
  date: string;
  discount: number;
  items: SaleItemInput[];
  status: SaleStatus;
}

export interface SaleFilters {
  query?: string;
  customerId?: string;
  status?: SaleStatus | "";
}

export interface SaleService {
  list(filters?: SaleFilters): Promise<Sale[]>;
  getById(id: string): Promise<Sale>;
  create(input: SaleInput): Promise<Sale>;
  update(id: string, input: SaleInput): Promise<Sale>;
  markCompleted(id: string): Promise<Sale>;
  remove(id: string): Promise<void>;
}
