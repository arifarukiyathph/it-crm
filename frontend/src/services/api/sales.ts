import type { Sale, SaleFilters, SaleInput, SaleService } from "../../types";
import { del, get, post, put } from "./client";

function toQueryString(filters?: SaleFilters): string {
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
 *   GET    /api/sales?q=&customerId=&status=
 *   GET    /api/sales/:id
 *   POST   /api/sales
 *   PUT    /api/sales/:id
 *   POST   /api/sales/:id/complete
 *   DELETE /api/sales/:id
 */
export const apiSaleService: SaleService = {
  list: (filters) => get<Sale[]>(`/sales${toQueryString(filters)}`),
  getById: (id) => get<Sale>(`/sales/${encodeURIComponent(id)}`),
  create: (input: SaleInput) => post<Sale>("/sales", input),
  update: (id, input: SaleInput) => put<Sale>(`/sales/${encodeURIComponent(id)}`, input),
  markCompleted: (id) => post<Sale>(`/sales/${encodeURIComponent(id)}/complete`, {}),
  remove: (id) => del<void>(`/sales/${encodeURIComponent(id)}`),
};
