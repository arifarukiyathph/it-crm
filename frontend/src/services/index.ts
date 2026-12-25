import { apiCustomerService } from "./api/customers";
import { apiDashboardService } from "./api/dashboard";
import { apiInventoryService } from "./api/inventory";
import { apiProductService } from "./api/products";
import { mockCustomerService } from "./mock/customers";
import { mockDashboardService } from "./mock/dashboard";
import { mockInventoryService } from "./mock/inventory";
import { mockProductService } from "./mock/products";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";
export const dashboardService = useMock ? mockDashboardService : apiDashboardService;
export const customerService = useMock ? mockCustomerService : apiCustomerService;
export const productService = useMock ? mockProductService : apiProductService;
export const inventoryService = useMock ? mockInventoryService : apiInventoryService;
