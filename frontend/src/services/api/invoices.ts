import type { Invoice, InvoiceFilters, InvoiceService } from "../../types";
import { get, post } from "./client";

function toQueryString(filters?: InvoiceFilters): string {
  if (!filters) return "";
  const params = new URLSearchParams();
  if (filters.query?.trim()) params.set("q", filters.query.trim());
  if (filters.customerId) params.set("customerId", filters.customerId);
  if (filters.gst) params.set("gst", filters.gst);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * REST adapter prepared for future Flask + MySQL endpoints (immutable invoices):
 *   GET  /api/invoices?q=&customerId=&gst=
 *   GET  /api/invoices/:id
 *   POST /api/invoices  { saleId }
 */
export const apiInvoiceService: InvoiceService = {
  list: (filters) => get<Invoice[]>(`/invoices${toQueryString(filters)}`),
  getById: (id) => get<Invoice>(`/invoices/${encodeURIComponent(id)}`),
  createFromSale: (saleId) => post<Invoice>("/invoices", { saleId }),
};
