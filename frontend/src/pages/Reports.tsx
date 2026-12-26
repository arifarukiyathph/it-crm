import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { REPORT_COLORS, ReportBarChart, ReportDoughnutChart } from "../components/reports/ReportCharts";
import { downloadCsv, makeReportFilename, type CsvCell } from "../components/reports/csv";
import { Card, StatCard, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { reportService } from "../services";
import type {
  AmcContract,
  InventoryItem,
  InvoicePaymentSummary,
  Payment,
  Purchase,
  ReportsData,
  Sale,
  ServiceRequest,
  Warranty,
} from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";

type ReportTab = "sales" | "purchases" | "payments" | "stock" | "services" | "expiry";

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

const statusTones: Record<string, string> = {
  Pending: "bg-amber-100 text-amber-800",
  Ordered: "bg-sky-100 text-sky-800",
  Received: "bg-emerald-100 text-emerald-800",
  Completed: "bg-emerald-100 text-emerald-800",
  Cancelled: "bg-slate-100 text-slate-700",
  Unpaid: "bg-red-100 text-red-800",
  "Partially paid": "bg-amber-100 text-amber-800",
  Paid: "bg-emerald-100 text-emerald-800",
  "In stock": "bg-emerald-100 text-emerald-800",
  "Low stock": "bg-amber-100 text-amber-800",
  "Out of stock": "bg-red-100 text-red-800",
  Open: "bg-amber-100 text-amber-800",
  "In progress": "bg-sky-100 text-sky-800",
  Active: "bg-emerald-100 text-emerald-800",
  Upcoming: "bg-sky-100 text-sky-800",
  "Expiring soon": "bg-amber-100 text-amber-800",
  Expired: "bg-red-100 text-red-800",
};

function ReportBadge({ status }: { status: string }) {
  return (
    <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${statusTones[status] ?? "bg-slate-100 text-slate-700"}`}>
      {status}
    </span>
  );
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(base: Date, days: number): Date {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

function CsvButton({
  label = "Download CSV",
  disabled,
  onClick,
}: {
  label?: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {label}
    </button>
  );
}

function TableCard({
  title,
  subtitle,
  onDownload,
  downloadDisabled,
  children,
}: {
  title: string;
  subtitle?: string;
  onDownload: () => void;
  downloadDisabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
        <CsvButton disabled={downloadDisabled} onClick={onDownload} />
      </div>
      {children}
    </section>
  );
}

const salesColumns: Column<Sale>[] = [
  {
    header: "Sale ID",
    cell: (s) => (
      <Link to={`/sales/${encodeURIComponent(s.id)}`} className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline">
        {s.id}
      </Link>
    ),
  },
  {
    header: "Customer",
    cell: (s) => (
      <div className="min-w-[140px]">
        {s.customerExists ? (
          <Link to={`/customers/${encodeURIComponent(s.customerId)}`} className="font-medium text-ink hover:text-brand hover:underline">
            {s.customerName}
          </Link>
        ) : (
          <span className="text-slate-500">{s.customerName}</span>
        )}
        <p className="font-mono text-xs text-slate-500">{s.customerId}</p>
      </div>
    ),
  },
  { header: "Date", cell: (s) => <span className="whitespace-nowrap tabular-nums">{s.date}</span> },
  { header: "Subtotal", className: "text-right", cell: (s) => <span className="whitespace-nowrap tabular-nums">{inr(s.subtotal)}</span> },
  { header: "Discount", className: "text-right", cell: (s) => <span className="whitespace-nowrap tabular-nums">{inr(s.discount)}</span> },
  { header: "GST", className: "text-right", cell: (s) => <span className="whitespace-nowrap tabular-nums">{inr(s.gstTotal)}</span> },
  { header: "Total", className: "text-right", cell: (s) => <span className="whitespace-nowrap font-medium tabular-nums">{inr(s.total)}</span> },
  { header: "Status", cell: (s) => <ReportBadge status={s.status} /> },
];

const purchaseColumns: Column<Purchase>[] = [
  {
    header: "Purchase ID",
    cell: (p) => (
      <Link to={`/purchases/${encodeURIComponent(p.id)}`} className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline">
        {p.id}
      </Link>
    ),
  },
  {
    header: "Supplier",
    cell: (p) => (
      <div className="min-w-[140px]">
        {p.supplierExists ? (
          <Link to={`/suppliers/${encodeURIComponent(p.supplierId)}`} className="font-medium text-ink hover:text-brand hover:underline">
            {p.supplierName}
          </Link>
        ) : (
          <span className="text-slate-500">{p.supplierName}</span>
        )}
        <p className="font-mono text-xs text-slate-500">{p.supplierId}</p>
      </div>
    ),
  },
  { header: "Date", cell: (p) => <span className="whitespace-nowrap tabular-nums">{p.date}</span> },
  { header: "Subtotal", className: "text-right", cell: (p) => <span className="whitespace-nowrap tabular-nums">{inr(p.subtotal)}</span> },
  { header: "GST", className: "text-right", cell: (p) => <span className="whitespace-nowrap tabular-nums">{inr(p.gstTotal)}</span> },
  { header: "Total", className: "text-right", cell: (p) => <span className="whitespace-nowrap font-medium tabular-nums">{inr(p.total)}</span> },
  { header: "Status", cell: (p) => <ReportBadge status={p.status} /> },
];

const paymentColumns: Column<Payment>[] = [
  {
    header: "Payment ID",
    cell: (p) => (
      <Link to={`/payments/${encodeURIComponent(p.id)}`} className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline">
        {p.id}
      </Link>
    ),
  },
  {
    header: "Invoice",
    cell: (p) => (
      <Link to={`/invoices/${encodeURIComponent(p.invoiceId)}`} className="whitespace-nowrap font-mono text-xs text-brand hover:underline">
        {p.invoiceId}
      </Link>
    ),
  },
  { header: "Customer", cell: (p) => <span className="min-w-[140px] block">{p.customerName}</span> },
  { header: "Date", cell: (p) => <span className="whitespace-nowrap tabular-nums">{p.date}</span> },
  { header: "Method", cell: (p) => <span className="whitespace-nowrap">{p.method}</span> },
  { header: "Reference", cell: (p) => <span className="text-slate-600">{p.referenceNote || "—"}</span> },
  { header: "Amount", className: "text-right", cell: (p) => <span className="whitespace-nowrap font-medium tabular-nums">{inr(p.amount)}</span> },
];

const invoiceBalanceColumns: Column<InvoicePaymentSummary>[] = [
  {
    header: "Invoice",
    cell: (inv) => (
      <Link to={`/invoices/${encodeURIComponent(inv.invoiceId)}`} className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline">
        {inv.invoiceId}
      </Link>
    ),
  },
  { header: "Customer", cell: (inv) => <span className="min-w-[140px] block">{inv.customerName}</span> },
  { header: "Invoice date", cell: (inv) => <span className="whitespace-nowrap tabular-nums">{inv.date}</span> },
  { header: "Total", className: "text-right", cell: (inv) => <span className="whitespace-nowrap tabular-nums">{inr(inv.invoiceTotal)}</span> },
  { header: "Paid", className: "text-right", cell: (inv) => <span className="whitespace-nowrap tabular-nums text-emerald-700">{inr(inv.paidAmount)}</span> },
  { header: "Balance", className: "text-right", cell: (inv) => <span className="whitespace-nowrap font-medium tabular-nums">{inr(inv.balanceAmount)}</span> },
  { header: "Status", cell: (inv) => <ReportBadge status={inv.paymentStatus} /> },
];

const stockColumns: Column<InventoryItem>[] = [
  {
    header: "Product ID",
    cell: (i) => (
      <Link to={`/inventory/${encodeURIComponent(i.productId)}`} className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline">
        {i.productId}
      </Link>
    ),
  },
  {
    header: "Product",
    cell: (i) => (
      <div className="min-w-[150px]">
        <p className="font-medium text-ink">{i.productName}</p>
        <p className="font-mono text-xs text-slate-500">{i.productCode}</p>
      </div>
    ),
  },
  { header: "Category", cell: (i) => <span className="whitespace-nowrap">{i.category}</span> },
  { header: "Brand", cell: (i) => <span className="whitespace-nowrap">{i.brand}</span> },
  { header: "Current stock", className: "text-right", cell: (i) => <span className="font-semibold tabular-nums">{i.currentStock}</span> },
  { header: "Reorder level", className: "text-right", cell: (i) => <span className="tabular-nums text-slate-600">{i.reorderLevel}</span> },
  { header: "Status", cell: (i) => <ReportBadge status={i.stockStatus} /> },
];

const serviceColumns: Column<ServiceRequest>[] = [
  {
    header: "Request ID",
    cell: (r) => (
      <Link to={`/services/${encodeURIComponent(r.id)}`} className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline">
        {r.id}
      </Link>
    ),
  },
  {
    header: "Customer",
    cell: (r) => (
      <div className="min-w-[140px]">
        {r.customerExists !== false ? (
          <Link to={`/customers/${encodeURIComponent(r.customerId)}`} className="font-medium text-ink hover:text-brand hover:underline">
            {r.customerName}
          </Link>
        ) : (
          <span className="text-slate-500">{r.customerName}</span>
        )}
        <p className="font-mono text-xs text-slate-500">{r.customerId}</p>
      </div>
    ),
  },
  { header: "Category", cell: (r) => <span className="whitespace-nowrap">{r.category}</span> },
  { header: "Technician", cell: (r) => <span className="whitespace-nowrap">{r.technicianName}</span> },
  { header: "Date", cell: (r) => <span className="whitespace-nowrap tabular-nums">{r.date}</span> },
  { header: "Charge", className: "text-right", cell: (r) => <span className="whitespace-nowrap tabular-nums">{inr(r.serviceCharge)}</span> },
  { header: "Status", cell: (r) => <ReportBadge status={r.status} /> },
];

const amcColumns: Column<AmcContract>[] = [
  {
    header: "AMC ID",
    cell: (c) => (
      <Link to={`/amc/${encodeURIComponent(c.id)}`} className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline">
        {c.id}
      </Link>
    ),
  },
  {
    header: "Customer",
    cell: (c) => (
      <div className="min-w-[140px]">
        {c.customerExists ? (
          <Link to={`/customers/${encodeURIComponent(c.customerId)}`} className="font-medium text-ink hover:text-brand hover:underline">
            {c.customerName}
          </Link>
        ) : (
          <span className="text-slate-500">{c.customerName}</span>
        )}
        <p className="font-mono text-xs text-slate-500">{c.customerId}</p>
      </div>
    ),
  },
  { header: "Start date", cell: (c) => <span className="whitespace-nowrap tabular-nums">{c.startDate}</span> },
  { header: "End date", cell: (c) => <span className="whitespace-nowrap font-medium tabular-nums">{c.endDate}</span> },
  {
    header: "Days left",
    className: "text-right",
    cell: (c) => <span className="whitespace-nowrap tabular-nums">{c.daysRemaining === null ? "—" : c.daysRemaining}</span>,
  },
  { header: "Amount", className: "text-right", cell: (c) => <span className="whitespace-nowrap tabular-nums">{inr(c.amount)}</span> },
  { header: "Status", cell: (c) => <ReportBadge status={c.status} /> },
];

const warrantyColumns: Column<Warranty>[] = [
  {
    header: "Warranty ID",
    cell: (w) => (
      <Link to={`/warranty/${encodeURIComponent(w.id)}`} className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline">
        {w.id}
      </Link>
    ),
  },
  { header: "Customer", cell: (w) => <span className="min-w-[140px] block">{w.customerName}</span> },
  { header: "Product", cell: (w) => <span className="min-w-[140px] block">{w.productName}</span> },
  {
    header: "Sale ID",
    cell: (w) => (
      <Link to={`/sales/${encodeURIComponent(w.saleId)}`} className="whitespace-nowrap font-mono text-xs text-brand hover:underline">
        {w.saleId}
      </Link>
    ),
  },
  { header: "End date", cell: (w) => <span className="whitespace-nowrap font-medium tabular-nums">{w.endDate}</span> },
  { header: "Days left", className: "text-right", cell: (w) => <span className="whitespace-nowrap tabular-nums">{w.daysRemaining}</span> },
  { header: "Claims", className: "text-right", cell: (w) => <span className="tabular-nums">{w.claimCount}</span> },
  { header: "Status", cell: (w) => <ReportBadge status={w.status} /> },
];

export default function Reports() {
  const [activeTab, setActiveTab] = useState<ReportTab>("sales");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [data, setData] = useState<ReportsData>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const rangeInvalid = Boolean(fromDate && toDate && fromDate > toDate);

  const loadReports = useCallback(async (from: string, to: string) => {
    if (from && to && from > to) {
      setError("The 'From' date cannot be after the 'To' date.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await reportService.getReports({ from: from || undefined, to: to || undefined });
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports(fromDate, toDate);
  }, [loadReports, fromDate, toDate]);

  useEffect(() => {
    const onSync = () => {
      if (!rangeInvalid) {
        void loadReports(fromDate, toDate);
      }
    };
    window.addEventListener("focus", onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener("focus", onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [loadReports, fromDate, toDate, rangeInvalid]);

  const applyPreset = (preset: "all" | "this-month" | "last-30" | "next-30") => {
    const today = new Date();
    if (preset === "all") {
      setFromDate("");
      setToDate("");
    } else if (preset === "this-month") {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      setFromDate(toIsoDate(start));
      setToDate(toIsoDate(end));
    } else if (preset === "last-30") {
      setFromDate(toIsoDate(addDays(today, -29)));
      setToDate(toIsoDate(today));
    } else if (preset === "next-30") {
      setFromDate(toIsoDate(today));
      setToDate(toIsoDate(addDays(today, 30)));
    }
  };

  const rangeLabel = useMemo(() => {
    if (fromDate && toDate) return `${fromDate} to ${toDate}`;
    if (fromDate) return `From ${fromDate}`;
    if (toDate) return `Up to ${toDate}`;
    return "All dates";
  }, [fromDate, toDate]);

  const tabs: { id: ReportTab; label: string; count?: number }[] = [
    { id: "sales", label: "Sales", count: data?.sales.summary.totalCount },
    { id: "purchases", label: "Purchases", count: data?.purchases.summary.totalCount },
    { id: "payments", label: "Payments & balance", count: data?.payments.summary.paymentCount },
    { id: "stock", label: "Stock & low stock", count: data?.stock.summary.totalProducts },
    { id: "services", label: "Service requests", count: data?.services.summary.totalCount },
    {
      id: "expiry",
      label: "AMC & warranty expiry",
      count: data ? data.expiry.summary.amcTotal + data.expiry.summary.warrantyTotal : undefined,
    },
  ];

  const exportSalesCsv = () => {
    if (!data) return;
    downloadCsv(
      makeReportFilename("sales", fromDate, toDate),
      ["Sale ID", "Customer ID", "Customer Name", "Date", "Subtotal", "Discount", "Taxable Amount", "GST", "Total", "Status"],
      data.sales.rows.map((s): CsvCell[] => [
        s.id,
        s.customerId,
        s.customerName,
        s.date,
        s.subtotal,
        s.discount,
        s.taxableAmount,
        s.gstTotal,
        s.total,
        s.status,
      ]),
    );
  };

  const exportPurchasesCsv = () => {
    if (!data) return;
    downloadCsv(
      makeReportFilename("purchases", fromDate, toDate),
      ["Purchase ID", "Supplier ID", "Supplier Name", "Date", "Subtotal", "GST", "Total", "Status"],
      data.purchases.rows.map((p): CsvCell[] => [
        p.id,
        p.supplierId,
        p.supplierName,
        p.date,
        p.subtotal,
        p.gstTotal,
        p.total,
        p.status,
      ]),
    );
  };

  const exportPaymentsCsv = () => {
    if (!data) return;
    downloadCsv(
      makeReportFilename("payments", fromDate, toDate),
      ["Payment ID", "Invoice ID", "Customer ID", "Customer Name", "Payment Date", "Method", "Reference Note", "Amount"],
      data.payments.payments.map((p): CsvCell[] => [
        p.id,
        p.invoiceId,
        p.customerId,
        p.customerName,
        p.date,
        p.method,
        p.referenceNote,
        p.amount,
      ]),
    );
  };

  const exportBalancesCsv = () => {
    if (!data) return;
    downloadCsv(
      makeReportFilename("invoice-balances", fromDate, toDate),
      ["Invoice ID", "Sale ID", "Customer ID", "Customer Name", "Invoice Date", "Invoice Total", "Paid Amount", "Balance Amount", "Status"],
      data.payments.invoiceBalances.map((inv): CsvCell[] => [
        inv.invoiceId,
        inv.saleId,
        inv.customerId,
        inv.customerName,
        inv.date,
        inv.invoiceTotal,
        inv.paidAmount,
        inv.balanceAmount,
        inv.paymentStatus,
      ]),
    );
  };

  const exportStockCsv = (rows: InventoryItem[], name: string) => {
    downloadCsv(
      makeReportFilename(name),
      ["Product ID", "Product Code", "Product Name", "Category", "Brand", "Product Status", "Current Stock", "Reorder Level", "Stock Status"],
      rows.map((i): CsvCell[] => [
        i.productId,
        i.productCode,
        i.productName,
        i.category,
        i.brand,
        i.productStatus,
        i.currentStock,
        i.reorderLevel,
        i.stockStatus,
      ]),
    );
  };

  const exportServicesCsv = () => {
    if (!data) return;
    downloadCsv(
      makeReportFilename("service-requests", fromDate, toDate),
      ["Request ID", "Customer ID", "Customer Name", "Category", "Priority", "Technician", "Request Date", "Service Charge", "Status"],
      data.services.rows.map((r): CsvCell[] => [
        r.id,
        r.customerId,
        r.customerName,
        r.category,
        r.priority,
        r.technicianName,
        r.date,
        r.serviceCharge,
        r.status,
      ]),
    );
  };

  const exportAmcCsv = () => {
    if (!data) return;
    downloadCsv(
      makeReportFilename("amc-expiry", fromDate, toDate),
      ["AMC ID", "Customer ID", "Customer Name", "Start Date", "End Date", "Days Remaining", "Amount", "Visits Included", "Status"],
      data.expiry.amcContracts.map((c): CsvCell[] => [
        c.id,
        c.customerId,
        c.customerName,
        c.startDate,
        c.endDate,
        c.daysRemaining,
        c.amount,
        c.visitsIncluded,
        c.status,
      ]),
    );
  };

  const exportWarrantyCsv = () => {
    if (!data) return;
    downloadCsv(
      makeReportFilename("warranty-expiry", fromDate, toDate),
      ["Warranty ID", "Sale ID", "Customer ID", "Customer Name", "Product ID", "Product Name", "Start Date", "End Date", "Days Remaining", "Claims", "Status"],
      data.expiry.warranties.map((w): CsvCell[] => [
        w.id,
        w.saleId,
        w.customerId,
        w.customerName,
        w.productId,
        w.productName,
        w.startDate,
        w.endDate,
        w.daysRemaining,
        w.claimCount,
        w.status,
      ]),
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Reports</h1>
        <p className="text-sm text-slate-500">
          {useMock
            ? "Calculated live from local module records (read-only) · Showing sample data stored in this browser"
            : "Calculated live from CRM module records (read-only)"}
        </p>
      </div>

      <Card title="Date range filter">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="report-from" className="mb-1 block text-xs font-medium text-slate-600">
              From date
            </label>
            <input
              id="report-from"
              type="date"
              className={`${fieldClass} tabular-nums`}
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="report-to" className="mb-1 block text-xs font-medium text-slate-600">
              To date
            </label>
            <input
              id="report-to"
              type="date"
              className={`${fieldClass} tabular-nums`}
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              onClick={() => applyPreset("all")}
            >
              All dates
            </button>
            <button
              type="button"
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              onClick={() => applyPreset("this-month")}
            >
              This month
            </button>
            <button
              type="button"
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              onClick={() => applyPreset("last-30")}
            >
              Last 30 days
            </button>
            <button
              type="button"
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              onClick={() => applyPreset("next-30")}
            >
              Next 30 days
            </button>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Active range: <span className="font-medium text-ink">{rangeLabel}</span> · Applies to transaction dates, payment/invoice dates, service dates, and AMC/warranty end dates. Current stock shows live levels as of today.
        </p>
        {error && (
          <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
      </Card>

      <div role="tablist" aria-label="Report sections" className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                active
                  ? "bg-brand text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-xs tabular-nums ${active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"}`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading && !data ? (
        <p className="py-8 text-center text-sm text-slate-500">Loading reports…</p>
      ) : !data ? null : (
        <div className="space-y-4">
          {activeTab === "sales" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Completed sales revenue" value={inr(data.sales.summary.completedRevenue)} note={`${data.sales.summary.completedCount} completed sale(s)`} />
                <StatCard label="Total sales records" value={String(data.sales.summary.totalCount)} note={`${data.sales.summary.pendingCount} pending · ${data.sales.summary.cancelledCount} cancelled`} />
                <StatCard label="GST collected" value={inr(data.sales.summary.gstCollected)} note="From completed sales" />
                <StatCard label="Total discounts" value={inr(data.sales.summary.discountTotal)} note="From completed sales" />
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <div className="min-w-0 lg:col-span-2">
                  <Card title="Completed sales by month">
                    <ReportBarChart
                      title="Completed sales by month"
                      data={data.sales.monthlyTrend}
                      datasetLabel="Sales (₹)"
                      currency
                      emptyMessage="No completed sales in the selected date range."
                    />
                  </Card>
                </div>
                <Card title="Sales by status">
                  <ReportDoughnutChart
                    title="Sales by status"
                    data={data.sales.statusBreakdown}
                    colors={["#D69E2E", "#0F6E8C", "#64748B"]}
                    emptyMessage="No sales records in the selected date range."
                  />
                </Card>
              </div>

              <TableCard
                title="Sales report"
                subtitle={`${data.sales.rows.length} record(s) · ${rangeLabel}`}
                onDownload={exportSalesCsv}
                downloadDisabled={data.sales.rows.length === 0}
              >
                <DataTable
                  columns={salesColumns}
                  rows={data.sales.rows}
                  emptyMessage="No sales records found for the selected date range."
                />
              </TableCard>
            </>
          )}

          {activeTab === "purchases" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Received purchase spend" value={inr(data.purchases.summary.receivedSpend)} note={`${data.purchases.summary.receivedCount} received order(s)`} />
                <StatCard label="Total purchase orders" value={String(data.purchases.summary.totalCount)} note={`${data.purchases.summary.orderedCount} ordered · ${data.purchases.summary.cancelledCount} cancelled`} />
                <StatCard label="Open ordered value" value={inr(data.purchases.summary.orderedValue)} note="Orders not yet received" />
                <StatCard label="GST on received orders" value={inr(data.purchases.summary.gstTotal)} note="From received purchases" />
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <div className="min-w-0 lg:col-span-2">
                  <Card title="Received purchases by month">
                    <ReportBarChart
                      title="Received purchases by month"
                      data={data.purchases.monthlyTrend}
                      datasetLabel="Purchases (₹)"
                      color="#14213D"
                      currency
                      emptyMessage="No received purchases in the selected date range."
                    />
                  </Card>
                </div>
                <Card title="Purchases by status">
                  <ReportDoughnutChart
                    title="Purchases by status"
                    data={data.purchases.statusBreakdown}
                    colors={["#0F6E8C", "#7C9885", "#64748B"]}
                    emptyMessage="No purchase records in the selected date range."
                  />
                </Card>
              </div>

              <TableCard
                title="Purchases report"
                subtitle={`${data.purchases.rows.length} record(s) · ${rangeLabel}`}
                onDownload={exportPurchasesCsv}
                downloadDisabled={data.purchases.rows.length === 0}
              >
                <DataTable
                  columns={purchaseColumns}
                  rows={data.purchases.rows}
                  emptyMessage="No purchase records found for the selected date range."
                />
              </TableCard>
            </>
          )}

          {activeTab === "payments" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Payments collected" value={inr(data.payments.summary.totalCollected)} note={`${data.payments.summary.paymentCount} payment(s) by payment date`} />
                <StatCard label="Total invoiced" value={inr(data.payments.summary.totalInvoiced)} note={`${data.payments.summary.invoiceCount} invoice(s) by invoice date`} />
                <StatCard label="Outstanding balance" value={inr(data.payments.summary.totalOutstanding)} note="Unpaid balance on invoices in range" />
                <StatCard
                  label="Invoice statuses"
                  value={`${data.payments.summary.unpaidInvoices} / ${data.payments.summary.partiallyPaidInvoices} / ${data.payments.summary.paidInvoices}`}
                  note="Unpaid / Partially paid / Paid"
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <div className="min-w-0 lg:col-span-2">
                  <Card title="Payments collected by method">
                    <ReportBarChart
                      title="Payments collected by method"
                      data={data.payments.byMethod}
                      datasetLabel="Amount (₹)"
                      color={REPORT_COLORS}
                      currency
                      emptyMessage="No payments recorded in the selected date range."
                    />
                  </Card>
                </div>
                <Card title="Invoices by payment status">
                  <ReportDoughnutChart
                    title="Invoices by payment status"
                    data={data.payments.byInvoiceStatus}
                    colors={["#DC2626", "#D69E2E", "#7C9885"]}
                    emptyMessage="No invoices in the selected date range."
                  />
                </Card>
              </div>

              <TableCard
                title="Payments received"
                subtitle={`${data.payments.payments.length} payment(s) filtered by payment date · ${rangeLabel}`}
                onDownload={exportPaymentsCsv}
                downloadDisabled={data.payments.payments.length === 0}
              >
                <DataTable
                  columns={paymentColumns}
                  rows={data.payments.payments}
                  emptyMessage="No payments found for the selected date range."
                />
              </TableCard>

              <TableCard
                title="Invoice balances & outstanding"
                subtitle={`${data.payments.invoiceBalances.length} invoice(s) filtered by invoice date · ${rangeLabel}`}
                onDownload={exportBalancesCsv}
                downloadDisabled={data.payments.invoiceBalances.length === 0}
              >
                <DataTable
                  columns={invoiceBalanceColumns}
                  rows={data.payments.invoiceBalances}
                  emptyMessage="No invoices found for the selected date range."
                />
              </TableCard>
            </>
          )}

          {activeTab === "stock" && (
            <>
              <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                Current stock report reflects live inventory levels across all products as of today and is not filtered by the date range above.
              </p>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Total units in stock" value={String(data.stock.summary.totalUnits)} note={`Across ${data.stock.summary.totalProducts} product(s)`} />
                <StatCard label="In stock" value={String(data.stock.summary.inStock)} note="Above reorder level" />
                <StatCard label="Low stock" value={String(data.stock.summary.lowStock)} note="1 to reorder level" />
                <StatCard label="Out of stock" value={String(data.stock.summary.outOfStock)} note="Zero units available" />
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <div className="min-w-0 lg:col-span-2">
                  <Card title="Stock units by category">
                    <ReportBarChart
                      title="Stock units by category"
                      data={data.stock.categoryUnits}
                      datasetLabel="Units"
                      color={REPORT_COLORS}
                      emptyMessage="No stock units available."
                    />
                  </Card>
                </div>
                <Card title="Products by stock status">
                  <ReportDoughnutChart
                    title="Products by stock status"
                    data={data.stock.statusBreakdown}
                    colors={["#7C9885", "#D69E2E", "#DC2626"]}
                    emptyMessage="No inventory products found."
                  />
                </Card>
              </div>

              <TableCard
                title="Low stock & out of stock items"
                subtitle={`${data.stock.lowStockRows.length} product(s) requiring attention`}
                onDownload={() => exportStockCsv(data.stock.lowStockRows, "low-stock")}
                downloadDisabled={data.stock.lowStockRows.length === 0}
              >
                <DataTable
                  columns={stockColumns}
                  rows={data.stock.lowStockRows}
                  emptyMessage="All products are currently above their reorder level."
                />
              </TableCard>

              <TableCard
                title="All inventory stock"
                subtitle={`${data.stock.rows.length} product(s)`}
                onDownload={() => exportStockCsv(data.stock.rows, "all-stock")}
                downloadDisabled={data.stock.rows.length === 0}
              >
                <DataTable
                  columns={stockColumns}
                  rows={data.stock.rows}
                  emptyMessage="No inventory records found."
                />
              </TableCard>
            </>
          )}

          {activeTab === "services" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Total service requests" value={String(data.services.summary.totalCount)} note={`${rangeLabel}`} />
                <StatCard label="Open" value={String(data.services.summary.openCount)} note="Awaiting technician action" />
                <StatCard label="In progress" value={String(data.services.summary.inProgressCount)} note="Currently active" />
                <StatCard label="Total service charges" value={inr(data.services.summary.totalCharges)} note={`${data.services.summary.completedCount} completed`} />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card title="Service requests by category">
                  <ReportDoughnutChart
                    title="Service requests by category"
                    data={data.services.byCategory}
                    emptyMessage="No service requests in the selected date range."
                  />
                </Card>
                <Card title="Service requests by status">
                  <ReportBarChart
                    title="Service requests by status"
                    data={data.services.byStatus}
                    datasetLabel="Requests"
                    color={["#D69E2E", "#0F6E8C", "#7C9885"]}
                    emptyMessage="No service requests in the selected date range."
                  />
                </Card>
              </div>

              <TableCard
                title="Service requests report"
                subtitle={`${data.services.rows.length} request(s) · ${rangeLabel}`}
                onDownload={exportServicesCsv}
                downloadDisabled={data.services.rows.length === 0}
              >
                <DataTable
                  columns={serviceColumns}
                  rows={data.services.rows}
                  emptyMessage="No service requests found for the selected date range."
                />
              </TableCard>
            </>
          )}

          {activeTab === "expiry" && (
            <>
              <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                Date range filter matches AMC and warranty <span className="font-medium text-ink">end dates</span>. Try “Next 30 days” to focus on upcoming expiries.
              </p>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="AMCs expiring soon" value={String(data.expiry.summary.amcExpiringSoon)} note={`${data.expiry.summary.amcTotal} AMC(s) in range · ${data.expiry.summary.amcExpired} expired`} />
                <StatCard label="Active AMCs" value={String(data.expiry.summary.amcActive)} note={`${data.expiry.summary.amcUpcoming} upcoming · ${data.expiry.summary.amcCancelled} cancelled`} />
                <StatCard label="Warranties expiring soon" value={String(data.expiry.summary.warrantyExpiringSoon)} note={`${data.expiry.summary.warrantyTotal} warranty(s) in range · ${data.expiry.summary.warrantyExpired} expired`} />
                <StatCard label="Active warranties" value={String(data.expiry.summary.warrantyActive)} note="More than 30 days remaining" />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card title="AMC contracts by status">
                  <ReportDoughnutChart
                    title="AMC contracts by status"
                    data={data.expiry.amcStatusBreakdown}
                    colors={["#0F6E8C", "#7C9885", "#D69E2E", "#DC2626", "#64748B"]}
                    emptyMessage="No AMC contracts end in the selected date range."
                  />
                </Card>
                <Card title="Warranties by status">
                  <ReportDoughnutChart
                    title="Warranties by status"
                    data={data.expiry.warrantyStatusBreakdown}
                    colors={["#7C9885", "#D69E2E", "#DC2626"]}
                    emptyMessage="No warranties end in the selected date range."
                  />
                </Card>
              </div>

              <TableCard
                title="AMC expiry report"
                subtitle={`${data.expiry.amcContracts.length} contract(s) sorted by earliest end date · ${rangeLabel}`}
                onDownload={exportAmcCsv}
                downloadDisabled={data.expiry.amcContracts.length === 0}
              >
                <DataTable
                  columns={amcColumns}
                  rows={data.expiry.amcContracts}
                  emptyMessage="No AMC contracts end in the selected date range."
                />
              </TableCard>

              <TableCard
                title="Warranty expiry report"
                subtitle={`${data.expiry.warranties.length} record(s) sorted by earliest end date · ${rangeLabel}`}
                onDownload={exportWarrantyCsv}
                downloadDisabled={data.expiry.warranties.length === 0}
              >
                <DataTable
                  columns={warrantyColumns}
                  rows={data.expiry.warranties}
                  emptyMessage="No warranties end in the selected date range."
                />
              </TableCard>
            </>
          )}
        </div>
      )}
    </div>
  );
}
