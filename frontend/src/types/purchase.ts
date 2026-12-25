import type { GstPercentage } from "./product";

export const purchaseStatuses = ["Ordered", "Received", "Cancelled"] as const;
export type PurchaseStatus = (typeof purchaseStatuses)[number];

export interface PurchaseItemInput {
  productId: string;
  quantity: number;
  purchasePrice: number;
  gstPercent: GstPercentage;
}

export interface PurchaseItemRecord extends PurchaseItemInput {
  lineSubtotal: number;
  lineGst: number;
  lineTotal: number;
}

export interface PurchaseItem extends PurchaseItemRecord {
  productName: string;
  productCode: string;
  productExists: boolean;
}

export interface PurchaseRecord {
  id: string;
  supplierId: string;
  date: string;
  items: PurchaseItemRecord[];
  subtotal: number;
  gstTotal: number;
  total: number;
  status: PurchaseStatus;
  stockApplied: boolean;
  stockAppliedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Purchase extends Omit<PurchaseRecord, "items"> {
  supplierName: string;
  supplierExists: boolean;
  items: PurchaseItem[];
}

export interface PurchaseInput {
  supplierId: string;
  date: string;
  items: PurchaseItemInput[];
  status: PurchaseStatus;
}

export interface PurchaseFilters {
  query?: string;
  supplierId?: string;
  status?: PurchaseStatus | "";
}

export interface PurchaseService {
  list(filters?: PurchaseFilters): Promise<Purchase[]>;
  getById(id: string): Promise<Purchase>;
  create(input: PurchaseInput): Promise<Purchase>;
  update(id: string, input: PurchaseInput): Promise<Purchase>;
  markReceived(id: string): Promise<Purchase>;
  remove(id: string): Promise<void>;
}
