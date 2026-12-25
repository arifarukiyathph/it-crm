import type { GstPercentage } from "./product";

export const quotationStatuses = ["Draft", "Sent", "Accepted", "Rejected"] as const;
export type QuotationStatus = (typeof quotationStatuses)[number];

export interface QuotationItemInput {
  productId: string;
  quantity: number;
  sellingPrice: number;
}

export interface QuotationItemRecord extends QuotationItemInput {
  gstPercent: GstPercentage;
  lineSubtotal: number;
  lineGst: number;
  lineTotal: number;
}

export interface QuotationItem extends QuotationItemRecord {
  productName: string;
  productCode: string;
  productExists: boolean;
}

export interface QuotationRecord {
  id: string;
  customerId: string;
  date: string;
  validUntil: string;
  items: QuotationItemRecord[];
  subtotal: number;
  discount: number;
  taxableAmount: number;
  gstTotal: number;
  total: number;
  status: QuotationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Quotation extends Omit<QuotationRecord, "items"> {
  customerName: string;
  customerCompany: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress: string;
  customerGst: string;
  customerExists: boolean;
  items: QuotationItem[];
}

export interface QuotationInput {
  customerId: string;
  date: string;
  validUntil: string;
  discount: number;
  items: QuotationItemInput[];
  status: QuotationStatus;
}

export interface QuotationFilters {
  query?: string;
  customerId?: string;
  status?: QuotationStatus | "";
}

export interface QuotationService {
  list(filters?: QuotationFilters): Promise<Quotation[]>;
  getById(id: string): Promise<Quotation>;
  create(input: QuotationInput): Promise<Quotation>;
  update(id: string, input: QuotationInput): Promise<Quotation>;
  remove(id: string): Promise<void>;
}
