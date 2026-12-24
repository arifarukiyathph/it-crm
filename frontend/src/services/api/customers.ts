import type { Customer, CustomerFilters, CustomerInput, CustomerService } from "../../types";
import { del, get, post, put } from "./client";

function toQueryString(filters?: CustomerFilters): string {
  if (!filters) return "";
  const params = new URLSearchParams();
  if (filters.query?.trim()) params.set("q", filters.query.trim());
  if (filters.type) params.set("type", filters.type);
  if (filters.status) params.set("status", filters.status);
  if (filters.gst) params.set("gst", filters.gst);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * REST adapter prepared for future Flask + MySQL endpoints:
 *   GET    /api/customers?q=&type=&status=&gst=
 *   GET    /api/customers/:id
 *   POST   /api/customers
 *   PUT    /api/customers/:id
 *   DELETE /api/customers/:id
 */
export const apiCustomerService: CustomerService = {
  list: (filters) => get<Customer[]>(`/customers${toQueryString(filters)}`),
  getById: (id) => get<Customer>(`/customers/${encodeURIComponent(id)}`),
  create: (input: CustomerInput) => post<Customer>("/customers", input),
  update: (id, input: CustomerInput) => put<Customer>(`/customers/${encodeURIComponent(id)}`, input),
  remove: (id) => del<void>(`/customers/${encodeURIComponent(id)}`),
};
