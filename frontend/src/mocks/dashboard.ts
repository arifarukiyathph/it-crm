import type { Point } from "../types";

export interface DashboardMockData {
  revenue: number;
  outstanding: number;
  lowStock: number;
  amcExpiring: number;
  sales: Point[];
}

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
};
