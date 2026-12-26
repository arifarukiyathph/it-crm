import type { AmcContract, AmcFilters, AmcInput, AmcRenewInput, AmcService, AmcSummary } from "../../types";
import { del, get, post, put } from "./client";

function toQueryString(filters?: AmcFilters): string {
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
 *   GET    /api/amc?q=&customerId=&status=
 *   GET    /api/amc/summary
 *   GET    /api/amc/:id
 *   POST   /api/amc
 *   PUT    /api/amc/:id
 *   POST   /api/amc/:id/renew
 *   DELETE /api/amc/:id
 */
export const apiAmcService: AmcService = {
  list: (filters) => get<AmcContract[]>(`/amc${toQueryString(filters)}`),
  getById: (id) => get<AmcContract>(`/amc/${encodeURIComponent(id)}`),
  getSummary: () => get<AmcSummary>("/amc/summary"),
  create: (input: AmcInput) => post<AmcContract>("/amc", input),
  update: (id, input: AmcInput) => put<AmcContract>(`/amc/${encodeURIComponent(id)}`, input),
  renew: (id, input: AmcRenewInput) => post<AmcContract>(`/amc/${encodeURIComponent(id)}/renew`, input),
  remove: (id) => del<void>(`/amc/${encodeURIComponent(id)}`),
};
