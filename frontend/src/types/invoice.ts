import type { GstPercentage } from "./product";

export interface InvoiceItem {
  productId: string;
  productName: string;
  productCode: string;
  quantity: number;
  sellingPrice: number;
  gstPercent: GstPercentage;
  lineSubtotal: number;
  lineGst: number;
  lineTotal: number;
}

export interface Invoice {
  id: string;
  saleId: string;
  date: string;
  customerId: string;
  customerName: string;
  customerCompany: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress: string;
  customerGst: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  taxableAmount: number;
  gstTotal: number;
  total: number;
  createdAt: string;
}

export interface InvoiceFilters {
  query?: string;
  customerId?: string;
  gst?: "" | "registered" | "unregistered";
}

export interface InvoiceService {
  list(filters?: InvoiceFilters): Promise<Invoice[]>;
  getById(id: string): Promise<Invoice>;
  createFromSale(saleId: string): Promise<Invoice>;
}
