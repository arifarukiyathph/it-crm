import type {
  ServiceRequest,
  ServiceRequestFilters,
  ServiceRequestInput,
  ServiceRequestService,
} from "../../types";
import { del, get, post, put } from "./client";

function toQueryString(filters?: ServiceRequestFilters): string {
  if (!filters) return "";
  const params = new URLSearchParams();
  if (filters.query?.trim()) params.set("q", filters.query.trim());
  if (filters.customerId) params.set("customerId", filters.customerId);
  if (filters.category) params.set("category", filters.category);
  if (filters.priority) params.set("priority", filters.priority);
  if (filters.status) params.set("status", filters.status);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * REST adapter prepared for future Flask + MySQL endpoints:
 *   GET    /api/service-requests?q=&customerId=&category=&priority=&status=
 *   GET    /api/service-requests/:id
 *   POST   /api/service-requests
 *   PUT    /api/service-requests/:id
 *   DELETE /api/service-requests/:id
 */
export const apiServiceRequestService: ServiceRequestService = {
  list: (filters) => get<ServiceRequest[]>(`/service-requests${toQueryString(filters)}`),
  getById: (id) => get<ServiceRequest>(`/service-requests/${encodeURIComponent(id)}`),
  create: (input: ServiceRequestInput) => post<ServiceRequest>("/service-requests", input),
  update: (id, input: ServiceRequestInput) =>
    put<ServiceRequest>(`/service-requests/${encodeURIComponent(id)}`, input),
  remove: (id) => del<void>(`/service-requests/${encodeURIComponent(id)}`),
};
