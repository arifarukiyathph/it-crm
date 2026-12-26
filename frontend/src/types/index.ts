import type { ServiceRequest } from "./service";

export interface Point { label: string; value: number }
export interface DashboardData {
  revenue: number; outstanding: number; lowStock: number; amcExpiring: number;
  sales: Point[]; requests: ServiceRequest[];
}
export interface DashboardService {
  getDashboard(): Promise<DashboardData>;
  getServiceRequestsByCustomer(customerId: string): Promise<ServiceRequest[]>;
}

export * from "./customer";
export * from "./product";
export * from "./inventory";
export * from "./supplier";
export * from "./purchase";
export * from "./quotation";
export * from "./sale";
export * from "./invoice";
export * from "./payment";
export * from "./service";
export * from "./amc";
export * from "./warranty";
export * from "./employee";
export * from "./report";
export * from "./settings";