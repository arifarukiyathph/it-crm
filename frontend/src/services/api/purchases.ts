import type { Purchase, PurchaseFilters, PurchaseInput, PurchaseService } from "../../types";
import { del, get, post, put } from "./client";

function toQueryString(filters?: PurchaseFilters): string {
  if (!filters) return "";
  const params = new URLSearchParams();
  if (filters.query?.trim()) params.set("q", filters.query.trim());
  if (filters.supplierId) params.set("supplierId", filters.supplierId);
  if (filters.status) params.set("status", filters.status);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * REST adapter prepared for future Flask + MySQL endpoints:
 *   GET    /api/purchases?q=&supplierId=&status=
 *   GET    /api/purchases/:id
 *   POST   /api/purchases
 *   PUT    /api/purchases/:id
 *   POST   /api/purchases/:id/receive
 *   DELETE /api/purchases/:id
 */
export const apiPurchaseService: PurchaseService = {
  list: (filters) => get<Purchase[]>(`/purchases${toQueryString(filters)}`),
  getById: (id) => get<Purchase>(`/purchases/${encodeURIComponent(id)}`),
  create: (input: PurchaseInput) => post<Purchase>("/purchases", input),
  update: (id, input: PurchaseInput) => put<Purchase>(`/purchases/${encodeURIComponent(id)}`, input),
  markReceived: (id) => post<Purchase>(`/purchases/${encodeURIComponent(id)}/receive`, {}),
  remove: (id) => del<void>(`/purchases/${encodeURIComponent(id)}`),
};
