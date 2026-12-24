import type { Point, ServiceRequestRecord } from "../types";

export interface DashboardMockData {
  revenue: number;
  outstanding: number;
  lowStock: number;
  amcExpiring: number;
  sales: Point[];
  requests: ServiceRequestRecord[];
}

const r = (
  n: number,
  customerId: string,
  category: ServiceRequestRecord["category"],
  status: ServiceRequestRecord["status"],
): ServiceRequestRecord => ({
  id: `SR-${1000 + n}`,
  customerId,
  category,
  status,
  date: `2026-12-${String(10 + n).padStart(2, "0")}`,
});

export const dashboardMock: DashboardMockData = {
  revenue: 485000,
  outstanding: 92500,
  lowStock: 6,
  amcExpiring: 4,
  sales: [
    ["Jul", 310000],
    ["Aug", 355000],
    ["Sep", 298000],
    ["Oct", 420000],
    ["Nov", 462000],
    ["Dec", 485000],
  ].map(([label, value]) => ({ label: String(label), value: Number(value) })),
  requests: [
    r(1, "CUST-1001", "Installation", "Completed"),
    r(2, "CUST-1002", "Repair", "In progress"),
    r(3, "CUST-1003", "Maintenance", "Open"),
    r(4, "CUST-1004", "Troubleshooting", "Open"),
    r(5, "CUST-1001", "Maintenance", "Completed"),
    r(6, "CUST-1006", "Installation", "In progress"),
  ],
};
