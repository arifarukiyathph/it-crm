import type {
  Warranty,
  WarrantyClaimInput,
  WarrantyFilters,
  WarrantyService,
  WarrantySummary,
} from "../../types";
import { get, post } from "./client";

function toQueryString(filters?: WarrantyFilters): string {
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
 *   GET  /api/warranties?q=&customerId=&status=
 *   GET  /api/warranties/summary
 *   GET  /api/warranties/:id
 *   POST /api/warranties/:id/claims
 */
export const apiWarrantyService: WarrantyService = {
  list: (filters) => get<Warranty[]>(`/warranties${toQueryString(filters)}`),
  getById: (id) => get<Warranty>(`/warranties/${encodeURIComponent(id)}`),
  getSummary: () => get<WarrantySummary>("/warranties/summary"),
  recordClaim: (warrantyId, input: WarrantyClaimInput) =>
    post<Warranty>(`/warranties/${encodeURIComponent(warrantyId)}/claims`, input),
};
