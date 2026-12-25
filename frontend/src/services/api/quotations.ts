import type { Quotation, QuotationFilters, QuotationInput, QuotationService } from "../../types";
import { del, get, post, put } from "./client";

function toQueryString(filters?: QuotationFilters): string {
  if (!filters) return "";
  const params = new URLSearchParams();
  if (filters.query?.trim()) params.set("q", filters.query.trim());
  if (filters.customerId) params.set("customerId", filters.customerId);
  if (filters.status) params.set("status", filters.status);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * REST adapter prepared for future Flask + MySQL endpoints:
 *   GET    /api/quotations?q=&customerId=&status=
 *   GET    /api/quotations/:id
 *   POST   /api/quotations
 *   PUT    /api/quotations/:id
 *   DELETE /api/quotations/:id
 */
export const apiQuotationService: QuotationService = {
  list: (filters) => get<Quotation[]>(`/quotations${toQueryString(filters)}`),
  getById: (id) => get<Quotation>(`/quotations/${encodeURIComponent(id)}`),
  create: (input: QuotationInput) => post<Quotation>("/quotations", input),
  update: (id, input: QuotationInput) => put<Quotation>(`/quotations/${encodeURIComponent(id)}`, input),
  remove: (id) => del<void>(`/quotations/${encodeURIComponent(id)}`),
};
