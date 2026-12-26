import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ClaimFormModal from "../components/warranty/ClaimFormModal";
import { WarrantyStatusBadge } from "../components/warranty/WarrantyBadges";
import { Card, StatCard, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { customerService, warrantyService } from "../services";
import {
  warrantyStatuses,
  type Customer,
  type Warranty,
  type WarrantyClaimInput,
  type WarrantyFilters,
  type WarrantyStatus,
  type WarrantySummary,
} from "../types";

const columns: Column<Warranty>[] = [
  {
    header: "Warranty ID",
    cell: (w) => (
      <Link
        to={`/warranty/${encodeURIComponent(w.id)}`}
        className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline"
      >
        {w.id}
      </Link>
    ),
  },
  {
    header: "Customer",
    cell: (w) => (
      <div className="min-w-[140px]">
        {w.customerExists ? (
          <Link
            to={`/customers/${encodeURIComponent(w.customerId)}`}
            className="font-medium text-ink hover:text-brand hover:underline"
          >
            {w.customerName}
          </Link>
        ) : (
          <span className="text-slate-500">{w.customerName}</span>
        )}
        <p className="font-mono text-xs text-slate-500">{w.customerId}</p>
      </div>
    ),
  },
  {
    header: "Product",
    cell: (w) => (
      <div className="min-w-[160px]">
        {w.productExists ? (
          <Link
            to={`/products/${encodeURIComponent(w.productId)}`}
            className="font-medium text-ink hover:text-brand hover:underline"
          >
            {w.productName}
          </Link>
        ) : (
          <span className="text-slate-500">{w.productName}</span>
        )}
        <p className="font-mono text-xs text-slate-500">{w.productId}</p>
      </div>
    ),
  },
  {
    header: "Sale ID",
    cell: (w) => (
      <Link
        to={`/sales/${encodeURIComponent(w.saleId)}`}
        className="whitespace-nowrap font-mono text-xs text-slate-700 hover:text-brand hover:underline"
      >
        {w.saleId}
      </Link>
    ),
  },
  {
    header: "Qty",
    className: "text-right",
    cell: (w) => <span className="whitespace-nowrap tabular-nums text-slate-700">{w.quantity}</span>,
  },
  {
    header: "Start date",
    cell: (w) => <span className="whitespace-nowrap tabular-nums text-slate-700">{w.startDate}</span>,
  },
  {
    header: "End date",
    cell: (w) => <span className="whitespace-nowrap tabular-nums text-slate-700">{w.endDate}</span>,
  },
  {
    header: "Claims",
    className: "text-right",
    cell: (w) => (
      <span className={`whitespace-nowrap tabular-nums ${w.claimCount > 0 ? "font-semibold text-ink" : "text-slate-400"}`}>
        {w.claimCount}
      </span>
    ),
  },
  {
    header: "Status",
    cell: (w) => <WarrantyStatusBadge status={w.status} />,
  },
];

export default function WarrantyPage() {
  const [warranties, setWarranties] = useState<Warranty[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [summary, setSummary] = useState<WarrantySummary>({
    total: 0,
    active: 0,
    expiringSoon: 0,
    expired: 0,
    totalClaims: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [query, setQuery] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<WarrantyStatus | "">("");

  const [claimTarget, setClaimTarget] = useState<Warranty>();
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async (filters: WarrantyFilters) => {
    try {
      setLoadError("");
      const [filteredRows, nextSummary, customerRows] = await Promise.all([
        warrantyService.list(filters),
        warrantyService.getSummary(),
        customerService.list(),
      ]);
      setWarranties(filteredRows);
      setSummary(nextSummary);
      setCustomers(customerRows);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load warranties.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData({ query, customerId: customerFilter, status: statusFilter });
  }, [loadData, query, customerFilter, statusFilter]);

  const refresh = () => loadData({ query, customerId: customerFilter, status: statusFilter });

  const hasActiveFilters = Boolean(query.trim() || customerFilter || statusFilter);
  const clearFilters = () => {
    setQuery("");
    setCustomerFilter("");
    setStatusFilter("");
  };

  const handleRecordClaim = async (input: WarrantyClaimInput) => {
    if (!claimTarget) return;
    await warrantyService.recordClaim(claimTarget.id, input);
    setNotice(`Recorded warranty claim for "${claimTarget.id}" (${claimTarget.productName}).`);
    setClaimTarget(undefined);
    await refresh();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Warranty</h1>
        <p className="text-sm text-slate-500">
          Automatically tracked from Completed sales (products with 0-month warranty are excluded)
        </p>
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
        <StatCard label="Total warranties" value={String(summary.total)} note={`${summary.totalClaims} recorded claims`} />
        <StatCard label="Active" value={String(summary.active)} note="More than 30 days left" />
        <StatCard label="Expiring soon" value={String(summary.expiringSoon)} note="Within next 30 days" />
        <StatCard label="Expired" value={String(summary.expired)} note="Past warranty end date" />
      </div>

      <Card title="Warranty records">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search warranty ID, sale ID, customer, product…"
            aria-label="Search warranties"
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
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select
            className={fieldClass}
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as WarrantyStatus | "")}
          >
            <option value="">All statuses</option>
            {warrantyStatuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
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
            ? "Loading warranties…"
            : hasActiveFilters
              ? `Showing ${warranties.length} of ${summary.total} warranties`
              : `${summary.total} ${summary.total === 1 ? "warranty" : "warranties"}`}
        </p>

        {loadError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load warranties: {loadError}{" "}
            <button type="button" className="font-medium underline" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading warranties…</p>
        ) : (
          <DataTable
            columns={columns}
            rows={warranties}
            emptyMessage={
              summary.total === 0
                ? "No warranty records yet. Complete a sale containing a product with a warranty period."
                : "No matching warranties. Change the search or filters."
            }
            renderActions={(w) => (
              <div className="inline-flex items-center justify-end gap-3">
                <Link to={`/warranty/${encodeURIComponent(w.id)}`} className="font-medium text-brand hover:underline">
                  View
                </Link>
                <button
                  type="button"
                  className="text-slate-700 hover:text-ink hover:underline"
                  onClick={() => setClaimTarget(w)}
                >
                  Claim
                </button>
              </div>
            )}
          />
        )}
      </Card>

      {claimTarget && (
        <ClaimFormModal
          warranty={claimTarget}
          onSave={handleRecordClaim}
          onClose={() => setClaimTarget(undefined)}
        />
      )}
    </div>
  );
}
