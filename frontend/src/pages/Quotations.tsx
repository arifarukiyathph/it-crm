import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import QuotationFormModal from "../components/quotations/QuotationFormModal";
import { QuotationStatusBadge } from "../components/quotations/QuotationStatusBadge";
import { Card, ConfirmDialog, StatCard, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { customerService, productService, quotationService } from "../services";
import {
  quotationStatuses,
  type Customer,
  type Product,
  type Quotation,
  type QuotationFilters,
  type QuotationInput,
  type QuotationStatus,
} from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";

type Notice = { tone: "success" | "error"; text: string };

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

const columns: Column<Quotation>[] = [
  {
    header: "Quotation ID",
    cell: (qt) => (
      <Link
        to={`/quotations/${encodeURIComponent(qt.id)}`}
        className="whitespace-nowrap font-mono text-xs font-medium text-brand hover:underline"
      >
        {qt.id}
      </Link>
    ),
  },
  {
    header: "Customer",
    cell: (qt) => (
      <div className="min-w-[160px]">
        {qt.customerExists ? (
          <Link
            to={`/customers/${encodeURIComponent(qt.customerId)}`}
            className="font-medium text-ink hover:text-brand hover:underline"
          >
            {qt.customerName}
          </Link>
        ) : (
          <span className="text-slate-500">{qt.customerName}</span>
        )}
        <p className="font-mono text-xs text-slate-500">{qt.customerId}</p>
      </div>
    ),
  },
  {
    header: "Date",
    cell: (qt) => <span className="whitespace-nowrap tabular-nums text-slate-700">{qt.date}</span>,
  },
  {
    header: "Valid until",
    cell: (qt) => <span className="whitespace-nowrap tabular-nums text-slate-700">{qt.validUntil}</span>,
  },
  {
    header: "Subtotal",
    className: "text-right",
    cell: (qt) => <span className="whitespace-nowrap tabular-nums text-slate-700">{inr(qt.subtotal)}</span>,
  },
  {
    header: "Discount",
    className: "text-right",
    cell: (qt) =>
      qt.discount > 0 ? (
        <span className="whitespace-nowrap tabular-nums text-slate-700">{inr(qt.discount)}</span>
      ) : (
        <span className="whitespace-nowrap text-xs text-slate-400">—</span>
      ),
  },
  {
    header: "Total",
    className: "text-right",
    cell: (qt) => <span className="whitespace-nowrap font-semibold tabular-nums text-ink">{inr(qt.total)}</span>,
  },
  {
    header: "Status",
    cell: (qt) => <QuotationStatusBadge status={qt.status} />,
  },
];

export default function Quotations() {
  const location = useLocation();
  const navigate = useNavigate();

  const [allQuotations, setAllQuotations] = useState<Quotation[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [query, setQuery] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<QuotationStatus | "">("");

  const [formModal, setFormModal] = useState<{ open: boolean; quotation?: Quotation }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<Quotation>();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [notice, setNotice] = useState<Notice | null>(() => {
    const state = location.state as { notice?: Notice } | null;
    return state?.notice ?? null;
  });

  useEffect(() => {
    const state = location.state as { notice?: Notice } | null;
    if (state?.notice) {
      setNotice(state.notice);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  const loadData = useCallback(async (filters: QuotationFilters) => {
    try {
      setLoadError("");
      const [summaryRows, filteredRows, customerRows, productRows] = await Promise.all([
        quotationService.list(),
        quotationService.list(filters),
        customerService.list(),
        productService.list(),
      ]);
      setAllQuotations(summaryRows);
      setQuotations(filteredRows);
      setCustomers(customerRows);
      setProducts(productRows);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load quotations.");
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

  const handleSaveQuotation = async (input: QuotationInput) => {
    if (formModal.quotation) {
      const updated = await quotationService.update(formModal.quotation.id, input);
      setNotice({ tone: "success", text: `Updated quotation "${updated.id}".` });
    } else {
      const created = await quotationService.create(input);
      setNotice({ tone: "success", text: `Created quotation "${created.id}".` });
    }
    setFormModal({ open: false });
    await refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await quotationService.remove(deleteTarget.id);
      setNotice({ tone: "success", text: `Deleted quotation "${deleteTarget.id}".` });
      setDeleteTarget(undefined);
      await refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete quotation.");
    } finally {
      setDeleting(false);
    }
  };

  const totalCount = allQuotations.length;
  const sentCount = allQuotations.filter((q) => q.status === "Sent").length;
  const acceptedCount = allQuotations.filter((q) => q.status === "Accepted").length;
  const acceptedValue = allQuotations
    .filter((q) => q.status === "Accepted")
    .reduce((sum, q) => sum + q.total, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Quotations</h1>
          <p className="text-sm text-slate-500">
            {useMock
              ? "Showing sample data · Create, track, and print customer price quotations (does not affect inventory)"
              : "Create, track, and print customer price quotations (does not affect inventory)"}
          </p>
        </div>
        <button
          type="button"
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90 disabled:opacity-60"
          disabled={!customers.length || !products.length}
          title={
            !customers.length || !products.length
              ? "Add at least one customer and one product first"
              : undefined
          }
          onClick={() => setFormModal({ open: true })}
        >
          + Add quotation
        </button>
      </div>

      {notice && (
        <div
          role={notice.tone === "error" ? "alert" : "status"}
          className={`flex items-center justify-between gap-3 rounded-md border px-4 py-2.5 text-sm ${
            notice.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            className="text-xs font-medium underline opacity-80 hover:opacity-100"
            onClick={() => setNotice(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total quotations" value={String(totalCount)} note="All quotes" />
        <StatCard label="Sent" value={String(sentCount)} note="Awaiting response" />
        <StatCard label="Accepted" value={String(acceptedCount)} note="Approved by customers" />
        <StatCard label="Accepted value" value={inr(acceptedValue)} note="Total incl. GST" />
      </div>

      <Card title="Quotation list">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search QT ID, customer, product…"
            aria-label="Search quotations"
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
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as QuotationStatus | "")}
          >
            <option value="">All statuses</option>
            {quotationStatuses.map((s) => (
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
            ? "Loading quotations…"
            : hasActiveFilters
              ? `Showing ${quotations.length} of ${totalCount} quotations`
              : `${totalCount} ${totalCount === 1 ? "quotation" : "quotations"}`}
        </p>

        {loadError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load quotations: {loadError}{" "}
            <button type="button" className="font-medium underline" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading quotations…</p>
        ) : (
          <DataTable
            columns={columns}
            rows={quotations}
            emptyMessage={
              totalCount === 0
                ? 'No quotations yet. Click "+ Add quotation" to create your first quote.'
                : "No matching quotations. Change the search or filters."
            }
            renderActions={(qt) => (
              <div className="inline-flex items-center justify-end gap-3">
                <Link to={`/quotations/${encodeURIComponent(qt.id)}`} className="font-medium text-brand hover:underline">
                  View
                </Link>
                <button
                  type="button"
                  className="text-slate-700 hover:text-ink hover:underline"
                  onClick={() => setFormModal({ open: true, quotation: qt })}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="text-red-600 hover:text-red-800 hover:underline"
                  onClick={() => {
                    setDeleteError("");
                    setDeleteTarget(qt);
                  }}
                >
                  Delete
                </button>
              </div>
            )}
          />
        )}
      </Card>

      {formModal.open && (
        <QuotationFormModal
          quotation={formModal.quotation}
          customers={customers}
          products={products}
          onSave={handleSaveQuotation}
          onClose={() => setFormModal({ open: false })}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete quotation"
          message={`Delete "${deleteTarget.id}" (${deleteTarget.customerName})? This action cannot be undone.`}
          confirmLabel="Delete quotation"
          busy={deleting}
          error={deleteError}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => {
            if (!deleting) {
              setDeleteError("");
              setDeleteTarget(undefined);
            }
          }}
        />
      )}
    </div>
  );
}
