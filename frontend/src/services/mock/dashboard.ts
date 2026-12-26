import { dashboardMock } from "../../mocks/dashboard";
import type { DashboardService } from "../../types";
import { mockServiceRequestService } from "./services";

export const mockDashboardService: DashboardService = {
  async getDashboard() {
    const requests = await mockServiceRequestService.list();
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
    return structuredClone(await mockServiceRequestService.list({ customerId }));
  },
};
