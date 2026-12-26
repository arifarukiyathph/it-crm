import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import SalePickerModal from "../components/invoices/SalePickerModal";
import { Card, StatCard, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { customerService, invoiceService, saleService } from "../services";
import type { Customer, Invoice, InvoiceFilters, Sale } from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

const columns: Column<Invoice>[] = [
  {
    header: "Invoice No.",
    cell: (inv) => (
      <Link
        to={`/invoices/${encodeURIComponent(inv.id)}`}
        className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline"
      >
        {inv.id}
      </Link>
    ),
  },
  {
    header: "Sale Ref",
    cell: (inv) => (
      <Link
        to={`/sales/${encodeURIComponent(inv.saleId)}`}
        className="whitespace-nowrap font-mono text-xs text-slate-700 hover:text-brand hover:underline"
      >
        {inv.saleId}
      </Link>
    ),
  },
  {
    header: "Customer",
    cell: (inv) => (
      <div className="min-w-[160px]">
        <p className="font-medium text-ink">{inv.customerName}</p>
        <p className="font-mono text-xs text-slate-500">
          {inv.customerGst ? inv.customerGst : "Unregistered"}
        </p>
      </div>
    ),
  },
  {
    header: "Date",
    cell: (inv) => <span className="whitespace-nowrap tabular-nums text-slate-700">{inv.date}</span>,
  },
  {
    header: "Discount",
    className: "text-right",
    cell: (inv) =>
      inv.discount > 0 ? (
        <span className="whitespace-nowrap tabular-nums text-slate-700">{inr(inv.discount)}</span>
      ) : (
        <span className="whitespace-nowrap text-xs text-slate-400">—</span>
      ),
  },
  {
    header: "GST",
    className: "text-right",
    cell: (inv) => <span className="whitespace-nowrap tabular-nums text-slate-700">{inr(inv.gstTotal)}</span>,
  },
  {
    header: "Total",
    className: "text-right",
    cell: (inv) => <span className="whitespace-nowrap font-semibold tabular-nums text-ink">{inr(inv.total)}</span>,
  },
];

export default function Invoices() {
  const [allInvoices, setAllInvoices] = useState<Invoice[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [completedSales, setCompletedSales] = useState<Sale[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [query, setQuery] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [gstFilter, setGstFilter] = useState<"" | "registered" | "unregistered">("");

  const [pickerOpen, setPickerOpen] = useState(false);
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async (filters: InvoiceFilters) => {
    try {
      setLoadError("");
      const [summaryRows, filteredRows, completedRows, customerRows] = await Promise.all([
        invoiceService.list(),
        invoiceService.list(filters),
        saleService.list({ status: "Completed" }),
        customerService.list(),
      ]);
      setAllInvoices(summaryRows);
      setInvoices(filteredRows);
      setCompletedSales(completedRows);
      setCustomers(customerRows);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load invoices.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData({ query, customerId: customerFilter, gst: gstFilter });
  }, [loadData, query, customerFilter, gstFilter]);

  const refresh = () => loadData({ query, customerId: customerFilter, gst: gstFilter });

  const hasActiveFilters = Boolean(query.trim() || customerFilter || gstFilter);
  const clearFilters = () => {
    setQuery("");
    setCustomerFilter("");
    setGstFilter("");
  };

  const handleCreateFromSale = async (saleId: string) => {
    const created = await invoiceService.createFromSale(saleId);
    setPickerOpen(false);
    setNotice(`Created invoice "${created.id}" from sale "${created.saleId}".`);
    await refresh();
  };

  const invoicedBySaleId = new Map(allInvoices.map((inv) => [inv.saleId, inv.id]));
  const totalInvoices = allInvoices.length;
  const totalInvoicedValue = allInvoices.reduce((sum, inv) => sum + inv.total, 0);
  const totalGstCollected = allInvoices.reduce((sum, inv) => sum + inv.gstTotal, 0);
  const uninvoicedCompletedCount = completedSales.filter((s) => !invoicedBySaleId.has(s.id)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Invoices</h1>
          <p className="text-sm text-slate-500">
            {useMock
              ? "Showing sample data · Immutable tax invoices generated from Completed sales (does not affect inventory)"
              : "Immutable tax invoices generated from Completed sales (does not affect inventory)"}
          </p>
        </div>
        <button
          type="button"
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
          onClick={() => setPickerOpen(true)}
        >
          + Create from sale
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"
        >
          <span>{notice}</span>
          <button
            type="button"
            className="text-xs font-medium underline opacity-80 hover:opacity-100"
            onClick={() => setNotice("")}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total invoices" value={String(totalInvoices)} note="Issued tax invoices" />
        <StatCard label="Invoiced value" value={inr(totalInvoicedValue)} note="Total incl. GST" />
        <StatCard label="GST billed" value={inr(totalGstCollected)} note="Across issued invoices" />
        <StatCard
          label="Ready to invoice"
          value={String(uninvoicedCompletedCount)}
          note="Completed sales without invoice"
        />
      </div>

      <Card title="Invoice register">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search invoice no., sale ID, customer, GST…"
            aria-label="Search invoices"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className={fieldClass}
            aria-label="Filter by customer"
            value={customerFilter}
            onChange={(e) => setCustomerFilter(e.target.value)}
          >
            <option value="">All customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            className={fieldClass}
            aria-label="Filter by GST registration"
            value={gstFilter}
            onChange={(e) => setGstFilter(e.target.value as "" | "registered" | "unregistered")}
          >
            <option value="">All GST status</option>
            <option value="registered">GST registered</option>
            <option value="unregistered">Unregistered</option>
          </select>
          {hasActiveFilters && (
            <button
              type="button"
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          )}
        </div>

        <p className="mb-2 text-xs text-slate-500">
          {loading
            ? "Loading invoices…"
            : hasActiveFilters
              ? `Showing ${invoices.length} of ${totalInvoices} invoices`
              : `${totalInvoices} ${totalInvoices === 1 ? "invoice" : "invoices"}`}
        </p>

        {loadError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load invoices: {loadError}{" "}
            <button type="button" className="font-medium underline" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading invoices…</p>
        ) : (
          <DataTable
            columns={columns}
            rows={invoices}
            emptyMessage={
              totalInvoices === 0
                ? 'No invoices yet. Click "+ Create from sale" to invoice a Completed sale.'
                : "No matching invoices. Change the search or filters."
            }
            renderActions={(inv) => (
              <div className="inline-flex items-center justify-end gap-3">
                <Link to={`/invoices/${encodeURIComponent(inv.id)}`} className="font-medium text-brand hover:underline">
                  View
                </Link>
                <span className="text-xs text-slate-400">Locked</span>
              </div>
            )}
          />
        )}
      </Card>

      {pickerOpen && (
        <SalePickerModal
          completedSales={completedSales}
          invoicedBySaleId={invoicedBySaleId}
          onCreate={handleCreateFromSale}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
