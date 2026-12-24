import { dashboardMock } from "../../mocks/dashboard";
import type { DashboardService, ServiceRequest, ServiceRequestRecord } from "../../types";
import { mockCustomerService } from "./customers";

async function resolveRequests(records: ServiceRequestRecord[]): Promise<ServiceRequest[]> {
  const customers = await mockCustomerService.list();
  const byId = new Map(customers.map((c) => [c.id, c]));

  return records.map((record) => {
    const customer = byId.get(record.customerId);
    return {
      ...record,
      customerName: customer?.name ?? "Deleted customer",
      customerExists: Boolean(customer),
    };
  });
}

export const mockDashboardService: DashboardService = {
  async getDashboard() {
    const requests = await resolveRequests(dashboardMock.requests);
    return structuredClone({
      revenue: dashboardMock.revenue,
      outstanding: dashboardMock.outstanding,
      lowStock: dashboardMock.lowStock,
      amcExpiring: dashboardMock.amcExpiring,
      sales: dashboardMock.sales,
      requests,
    });
  },

  async getServiceRequestsByCustomer(customerId) {
    const matching = dashboardMock.requests.filter((r) => r.customerId === customerId);
    return structuredClone(await resolveRequests(matching));
  },
};
