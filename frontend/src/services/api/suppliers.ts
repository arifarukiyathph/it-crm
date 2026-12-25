import type { Supplier, SupplierFilters, SupplierInput, SupplierService } from "../../types";
import { del, get, post, put } from "./client";

function toQueryString(filters?: SupplierFilters): string {
  if (!filters) return "";
  const params = new URLSearchParams();
  if (filters.query?.trim()) params.set("q", filters.query.trim());
  if (filters.status) params.set("status", filters.status);
  if (filters.gst) params.set("gst", filters.gst);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * REST adapter prepared for future Flask + MySQL endpoints:
 *   GET    /api/suppliers?q=&status=&gst=
 *   GET    /api/suppliers/:id
 *   POST   /api/suppliers
 *   PUT    /api/suppliers/:id
 *   DELETE /api/suppliers/:id
 */
export const apiSupplierService: SupplierService = {
  list: (filters) => get<Supplier[]>(`/suppliers${toQueryString(filters)}`),
  getById: (id) => get<Supplier>(`/suppliers/${encodeURIComponent(id)}`),
  create: (input: SupplierInput) => post<Supplier>("/suppliers", input),
  update: (id, input: SupplierInput) => put<Supplier>(`/suppliers/${encodeURIComponent(id)}`, input),
  remove: (id) => del<void>(`/suppliers/${encodeURIComponent(id)}`),
};
