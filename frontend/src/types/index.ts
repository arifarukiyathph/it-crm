export const categories = ["Installation", "Maintenance", "Troubleshooting", "Repair"] as const;
export const statuses = ["Open", "In progress", "Completed"] as const;

export interface ServiceRequestRecord {
  id: string;
  customerId: string;
  category: (typeof categories)[number];
  status: (typeof statuses)[number];
  date: string;
}
export interface ServiceRequest extends ServiceRequestRecord {
  customerName: string;
  customerExists?: boolean;
}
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
