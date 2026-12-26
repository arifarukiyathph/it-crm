import type {
  AmcContract,
  InventoryItem,
  InvoicePaymentSummary,
  Payment,
  Purchase,
  Sale,
  ServiceRequest,
  Warranty,
} from "./index";
import type { Point } from "./index";

export interface ReportDateRange {
  from?: string;
  to?: string;
}

export interface SalesReportSummary {
  totalCount: number;
  completedCount: number;
  pendingCount: number;
  cancelledCount: number;
  completedRevenue: number;
  gstCollected: number;
  discountTotal: number;
}

export interface SalesReportData {
  rows: Sale[];
  summary: SalesReportSummary;
  monthlyTrend: Point[];
  statusBreakdown: Point[];
}

export interface PurchasesReportSummary {
  totalCount: number;
  receivedCount: number;
  orderedCount: number;
  cancelledCount: number;
  receivedSpend: number;
  orderedValue: number;
  gstTotal: number;
}

export interface PurchasesReportData {
  rows: Purchase[];
  summary: PurchasesReportSummary;
  monthlyTrend: Point[];
  statusBreakdown: Point[];
}

export interface PaymentsReportSummary {
  totalCollected: number;
  totalInvoiced: number;
  totalOutstanding: number;
  paymentCount: number;
  invoiceCount: number;
  unpaidInvoices: number;
  partiallyPaidInvoices: number;
  paidInvoices: number;
}

export interface PaymentsReportData {
  payments: Payment[];
  invoiceBalances: InvoicePaymentSummary[];
  summary: PaymentsReportSummary;
  byMethod: Point[];
  byInvoiceStatus: Point[];
}

export interface StockReportSummary {
  totalProducts: number;
  totalUnits: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
}

export interface StockReportData {
  rows: InventoryItem[];
  lowStockRows: InventoryItem[];
  summary: StockReportSummary;
  statusBreakdown: Point[];
  categoryUnits: Point[];
}

export interface ServicesReportSummary {
  totalCount: number;
  openCount: number;
  inProgressCount: number;
  completedCount: number;
  totalCharges: number;
}

export interface ServicesReportData {
  rows: ServiceRequest[];
  summary: ServicesReportSummary;
  byCategory: Point[];
  byStatus: Point[];
}

export interface ExpiryReportSummary {
  amcTotal: number;
  amcActive: number;
  amcUpcoming: number;
  amcExpiringSoon: number;
  amcExpired: number;
  amcCancelled: number;
  warrantyTotal: number;
  warrantyActive: number;
  warrantyExpiringSoon: number;
  warrantyExpired: number;
}

export interface ExpiryReportData {
  amcContracts: AmcContract[];
  warranties: Warranty[];
  summary: ExpiryReportSummary;
  amcStatusBreakdown: Point[];
  warrantyStatusBreakdown: Point[];
}

export interface ReportsData {
  dateRange: ReportDateRange;
  generatedAt: string;
  sales: SalesReportData;
  purchases: PurchasesReportData;
  payments: PaymentsReportData;
  stock: StockReportData;
  services: ServicesReportData;
  expiry: ExpiryReportData;
}

export interface ReportService {
  getReports(dateRange?: ReportDateRange): Promise<ReportsData>;
}
