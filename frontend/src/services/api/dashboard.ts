import type { DashboardData, DashboardService, ServiceRequest } from "../../types";
import { get } from "./client";

export const apiDashboardService: DashboardService = {
  getDashboard: () => get<DashboardData>("/dashboard"),
  getServiceRequestsByCustomer: (customerId) =>
    get<ServiceRequest[]>(`/customers/${encodeURIComponent(customerId)}/service-requests`),
};
