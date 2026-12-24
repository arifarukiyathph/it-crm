import { apiCustomerService } from "./api/customers";
import { apiDashboardService } from "./api/dashboard";
import { mockCustomerService } from "./mock/customers";
import { mockDashboardService } from "./mock/dashboard";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";
export const dashboardService = useMock ? mockDashboardService : apiDashboardService;
export const customerService = useMock ? mockCustomerService : apiCustomerService;
