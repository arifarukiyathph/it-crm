import {
  amcStatuses,
  categories,
  invoicePaymentStatuses,
  paymentMethods,
  purchaseStatuses,
  saleStatuses,
  statuses as serviceStatuses,
  stockStatuses,
  warrantyStatuses,
  type Point,
  type ReportDateRange,
  type ReportService,
  type ReportsData,
} from "../../types";
import { mockAmcService } from "./amc";
import { mockInventoryService } from "./inventory";
import { mockPaymentService } from "./payments";
import { mockPurchaseService } from "./purchases";
import { mockSaleService } from "./sales";
import { mockServiceRequestService } from "./services";
import { mockWarrantyService } from "./warranty";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function normalizeRange(range?: ReportDateRange): ReportDateRange {
  const from = range?.from?.trim() || undefined;
  const to = range?.to?.trim() || undefined;
  if (from && to && from > to) {
    throw new Error("The 'From' date cannot be after the 'To' date.");
  }
  return { from, to };
}

function inDateRange(date: string, range: ReportDateRange): boolean {
  if (!date) return !range.from && !range.to;
  if (range.from && date < range.from) return false;
  if (range.to && date > range.to) return false;
  return true;
}

function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split("-");
  const year = Number.parseInt(yearStr, 10);
  const month = Number.parseInt(monthStr, 10);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return monthKey;
  return new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric" }).format(
    new Date(year, month - 1, 1),
  );
}

function buildMonthlyTotals<T extends { date: string; total: number }>(rows: T[]): Point[] {
  const byMonth = new Map<string, number>();
  for (const row of rows) {
    const key = row.date.slice(0, 7);
    if (!key) continue;
    byMonth.set(key, (byMonth.get(key) ?? 0) + row.total);
  }
  return Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, total]) => ({ label: formatMonthLabel(key), value: round2(total) }));
}

export const mockReportService: ReportService = {
  async getReports(inputRange?: ReportDateRange): Promise<ReportsData> {
    const dateRange = normalizeRange(inputRange);

    const [
      allSales,
      allPurchases,
      allPayments,
      allInvoiceBalances,
      allStock,
      allRequests,
      allAmcs,
      allWarranties,
    ] = await Promise.all([
      mockSaleService.list(),
      mockPurchaseService.list(),
      mockPaymentService.list(),
      mockPaymentService.listInvoiceBalances(),
      mockInventoryService.list(),
      mockServiceRequestService.list(),
      mockAmcService.list(),
      mockWarrantyService.list(),
    ]);

    // 1. Sales report
    const salesRows = allSales
      .filter((s) => inDateRange(s.date, dateRange))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    const completedSales = salesRows.filter((s) => s.status === "Completed");
    const salesSummary = {
      totalCount: salesRows.length,
      completedCount: completedSales.length,
      pendingCount: salesRows.filter((s) => s.status === "Pending").length,
      cancelledCount: salesRows.filter((s) => s.status === "Cancelled").length,
      completedRevenue: round2(completedSales.reduce((sum, s) => sum + s.total, 0)),
      gstCollected: round2(completedSales.reduce((sum, s) => sum + s.gstTotal, 0)),
      discountTotal: round2(completedSales.reduce((sum, s) => sum + s.discount, 0)),
    };

    // 2. Purchases report
    const purchaseRows = allPurchases
      .filter((p) => inDateRange(p.date, dateRange))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    const receivedPurchases = purchaseRows.filter((p) => p.status === "Received");
    const orderedPurchases = purchaseRows.filter((p) => p.status === "Ordered");
    const purchaseSummary = {
      totalCount: purchaseRows.length,
      receivedCount: receivedPurchases.length,
      orderedCount: orderedPurchases.length,
      cancelledCount: purchaseRows.filter((p) => p.status === "Cancelled").length,
      receivedSpend: round2(receivedPurchases.reduce((sum, p) => sum + p.total, 0)),
      orderedValue: round2(orderedPurchases.reduce((sum, p) => sum + p.total, 0)),
      gstTotal: round2(receivedPurchases.reduce((sum, p) => sum + p.gstTotal, 0)),
    };

    // 3. Payments & outstanding balance report
    const paymentRows = allPayments
      .filter((p) => inDateRange(p.date, dateRange))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    const invoiceBalanceRows = allInvoiceBalances
      .filter((inv) => inDateRange(inv.date, dateRange))
      .sort((a, b) => b.date.localeCompare(a.date) || b.invoiceId.localeCompare(a.invoiceId));
    const paymentsSummary = {
      totalCollected: round2(paymentRows.reduce((sum, p) => sum + p.amount, 0)),
      totalInvoiced: round2(invoiceBalanceRows.reduce((sum, inv) => sum + inv.invoiceTotal, 0)),
      totalOutstanding: round2(invoiceBalanceRows.reduce((sum, inv) => sum + inv.balanceAmount, 0)),
      paymentCount: paymentRows.length,
      invoiceCount: invoiceBalanceRows.length,
      unpaidInvoices: invoiceBalanceRows.filter((inv) => inv.paymentStatus === "Unpaid").length,
      partiallyPaidInvoices: invoiceBalanceRows.filter((inv) => inv.paymentStatus === "Partially paid").length,
      paidInvoices: invoiceBalanceRows.filter((inv) => inv.paymentStatus === "Paid").length,
    };

    // 4. Stock & low stock report (live snapshot, unaffected by date filter)
    const lowStockRows = allStock.filter((i) => i.stockStatus === "Low stock" || i.stockStatus === "Out of stock");
    const categoryTotals = new Map<string, number>();
    for (const item of allStock) {
      categoryTotals.set(item.category, (categoryTotals.get(item.category) ?? 0) + item.currentStock);
    }
    const stockSummary = {
      totalProducts: allStock.length,
      totalUnits: allStock.reduce((sum, i) => sum + i.currentStock, 0),
      inStock: allStock.filter((i) => i.stockStatus === "In stock").length,
      lowStock: allStock.filter((i) => i.stockStatus === "Low stock").length,
      outOfStock: allStock.filter((i) => i.stockStatus === "Out of stock").length,
    };

    // 5. Service requests by category and status
    const serviceRows = allRequests
      .filter((r) => inDateRange(r.date, dateRange))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    const servicesSummary = {
      totalCount: serviceRows.length,
      openCount: serviceRows.filter((r) => r.status === "Open").length,
      inProgressCount: serviceRows.filter((r) => r.status === "In progress").length,
      completedCount: serviceRows.filter((r) => r.status === "Completed").length,
      totalCharges: round2(serviceRows.reduce((sum, r) => sum + r.serviceCharge, 0)),
    };

    // 6. AMC & warranty expiry report (filtered by endDate when date range is provided)
    const amcRows = allAmcs
      .filter((c) => inDateRange(c.endDate, dateRange))
      .sort((a, b) => a.endDate.localeCompare(b.endDate) || a.id.localeCompare(b.id));
    const warrantyRows = allWarranties
      .filter((w) => inDateRange(w.endDate, dateRange))
      .sort((a, b) => a.endDate.localeCompare(b.endDate) || a.id.localeCompare(b.id));
    const expirySummary = {
      amcTotal: amcRows.length,
      amcActive: amcRows.filter((c) => c.status === "Active").length,
      amcUpcoming: amcRows.filter((c) => c.status === "Upcoming").length,
      amcExpiringSoon: amcRows.filter((c) => c.status === "Expiring soon").length,
      amcExpired: amcRows.filter((c) => c.status === "Expired").length,
      amcCancelled: amcRows.filter((c) => c.status === "Cancelled").length,
      warrantyTotal: warrantyRows.length,
      warrantyActive: warrantyRows.filter((w) => w.status === "Active").length,
      warrantyExpiringSoon: warrantyRows.filter((w) => w.status === "Expiring soon").length,
      warrantyExpired: warrantyRows.filter((w) => w.status === "Expired").length,
    };

    return structuredClone({
      dateRange,
      generatedAt: new Date().toISOString(),
      sales: {
        rows: salesRows,
        summary: salesSummary,
        monthlyTrend: buildMonthlyTotals(completedSales),
        statusBreakdown: saleStatuses.map((status) => ({
          label: status,
          value: salesRows.filter((s) => s.status === status).length,
        })),
      },
      purchases: {
        rows: purchaseRows,
        summary: purchaseSummary,
        monthlyTrend: buildMonthlyTotals(receivedPurchases),
        statusBreakdown: purchaseStatuses.map((status) => ({
          label: status,
          value: purchaseRows.filter((p) => p.status === status).length,
        })),
      },
      payments: {
        payments: paymentRows,
        invoiceBalances: invoiceBalanceRows,
        summary: paymentsSummary,
        byMethod: paymentMethods.map((method) => ({
          label: method,
          value: round2(paymentRows.filter((p) => p.method === method).reduce((sum, p) => sum + p.amount, 0)),
        })),
        byInvoiceStatus: invoicePaymentStatuses.map((status) => ({
          label: status,
          value: invoiceBalanceRows.filter((inv) => inv.paymentStatus === status).length,
        })),
      },
      stock: {
        rows: allStock,
        lowStockRows,
        summary: stockSummary,
        statusBreakdown: stockStatuses.map((status) => ({
          label: status,
          value: allStock.filter((i) => i.stockStatus === status).length,
        })),
        categoryUnits: Array.from(categoryTotals.entries())
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([label, value]) => ({ label, value })),
      },
      services: {
        rows: serviceRows,
        summary: servicesSummary,
        byCategory: categories.map((cat) => ({
          label: cat,
          value: serviceRows.filter((r) => r.category === cat).length,
        })),
        byStatus: serviceStatuses.map((status) => ({
          label: status,
          value: serviceRows.filter((r) => r.status === status).length,
        })),
      },
      expiry: {
        amcContracts: amcRows,
        warranties: warrantyRows,
        summary: expirySummary,
        amcStatusBreakdown: amcStatuses.map((status) => ({
          label: status,
          value: amcRows.filter((c) => c.status === status).length,
        })),
        warrantyStatusBreakdown: warrantyStatuses.map((status) => ({
          label: status,
          value: warrantyRows.filter((w) => w.status === status).length,
        })),
      },
    });
  },
};
