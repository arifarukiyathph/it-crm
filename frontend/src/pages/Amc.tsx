import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AmcFormModal from "../components/amc/AmcFormModal";
import { AmcStatusBadge } from "../components/amc/AmcStatusBadge";
import { Card, ConfirmDialog, StatCard, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { amcService, customerService, productService } from "../services";
import {
  amcStatuses,
  type AmcContract,
  type AmcFilters,
  type AmcInput,
  type AmcRenewInput,
  type AmcStatus,
  type AmcSummary,
  type Customer,
  type Product,
} from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";

type Notice = { tone: "success" | "error"; text: string };

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

const columns: Column<AmcContract>[] = [
  {
    header: "AMC ID",
    cell: (c) => (
      <div className="whitespace-nowrap">
        <Link
          to={`/amc/${encodeURIComponent(c.id)}`}
          className="font-mono text-xs font-semibold text-brand hover:underline"
        >
          {c.id}
        </Link>
        {c.renewedFromId && (
          <p className="font-mono text-[11px] text-slate-500">From {c.renewedFromId}</p>
        )}
      </div>
    ),
  },
  {
    header: "Customer",
    cell: (c) => (
      <div className="min-w-[150px]">
        {c.customerExists ? (
          <Link
            to={`/customers/${encodeURIComponent(c.customerId)}`}
            className="font-medium text-ink hover:text-brand hover:underline"
          >
            {c.customerName}
          </Link>
        ) : (
          <span className="text-slate-500">{c.customerName}</span>
        )}
        <p className="font-mono text-xs text-slate-500">{c.customerId}</p>
      </div>
    ),
  },
  {
    header: "Covered products",
    cell: (c) => (
      <span className="whitespace-nowrap text-slate-700 tabular-nums">
        {c.coveredProducts.length} {c.coveredProducts.length === 1 ? "product" : "products"}
      </span>
    ),
  },
  {
    header: "Start date",
    cell: (c) => <span className="whitespace-nowrap tabular-nums text-slate-700">{c.startDate}</span>,
  },
  {
    header: "End date",
    cell: (c) => <span className="whitespace-nowrap tabular-nums text-slate-700">{c.endDate}</span>,
  },
  {
    header: "Visits",
    className: "text-right",
    cell: (c) => <span className="whitespace-nowrap tabular-nums text-slate-700">{c.visitsIncluded}</span>,
  },
  {
    header: "Amount",
    className: "text-right",
    cell: (c) => <span className="whitespace-nowrap font-semibold tabular-nums text-ink">{inr(c.amount)}</span>,
  },
  {
    header: "Status",
    cell: (c) => <AmcStatusBadge status={c.status} />,
  },
];

export default function Amc() {
  const location = useLocation();
  const navigate = useNavigate();

  const [contracts, setContracts] = useState<AmcContract[]>([]);
  const [summary, setSummary] = useState<AmcSummary>({
    total: 0,
    upcoming: 0,
    active: 0,
    expiringSoon: 0,
    expired: 0,
    cancelled: 0,
  });
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [query, setQuery] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<AmcStatus | "">("");

  const [modalState, setModalState] = useState<{
    open: boolean;
    mode: "create" | "edit" | "renew";
    contract?: AmcContract;
  }>({ open: false, mode: "create" });
  const [deleteTarget, setDeleteTarget] = useState<AmcContract>();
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

  const loadData = useCallback(async (filters: AmcFilters) => {
    try {
      setLoadError("");
      const [filteredRows, nextSummary, customerRows, productRows] = await Promise.all([
        amcService.list(filters),
        amcService.getSummary(),
        customerService.list(),
        productService.list(),
      ]);
      setContracts(filteredRows);
      setSummary(nextSummary);
      setCustomers(customerRows);
      setProducts(productRows);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load AMC contracts.");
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

  const handleSave = async (input: AmcInput) => {
    if (modalState.mode === "edit" && modalState.contract) {
      const updated = await amcService.update(modalState.contract.id, input);
      setNotice({ tone: "success", text: `Updated AMC contract "${updated.id}".` });
    } else {
      const created = await amcService.create(input);
      setNotice({ tone: "success", text: `Added AMC contract "${created.id}".` });
    }
    setModalState({ open: false, mode: "create" });
    await refresh();
  };

  const handleRenew = async (input: AmcRenewInput) => {
    if (!modalState.contract) return;
    const renewed = await amcService.renew(modalState.contract.id, input);
    setNotice({
      tone: "success",
      text: `Renewed "${modalState.contract.id}" into new contract "${renewed.id}".`,
    });
    setModalState({ open: false, mode: "create" });
    await refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await amcService.remove(deleteTarget.id);
      setNotice({ tone: "success", text: `Deleted AMC contract "${deleteTarget.id}".` });
      setDeleteTarget(undefined);
      await refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete AMC contract.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">AMC</h1>
          <p className="text-sm text-slate-500">
            {useMock
              ? "Showing sample data · Track Annual Maintenance Contracts, renewals, and expiry alerts"
              : "Track Annual Maintenance Contracts, renewals, and expiry alerts"}
          </p>
        </div>
        <button
          type="button"
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90 disabled:opacity-60"
          disabled={!customers.length || !products.length}
          onClick={() => setModalState({ open: true, mode: "create" })}
        >
          + Add contract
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
        <StatCard label="Total contracts" value={String(summary.total)} note={`${summary.upcoming} upcoming · ${summary.cancelled} cancelled`} />
        <StatCard label="Active" value={String(summary.active)} note="More than 30 days left" />
        <StatCard label="Expiring soon" value={String(summary.expiringSoon)} note="Within next 30 days" />
        <StatCard label="Expired" value={String(summary.expired)} note="Past contract end date" />
      </div>

      <Card title="AMC contracts">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search AMC ID, customer, product, notes…"
            aria-label="Search AMC contracts"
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
            onChange={(e) => setStatusFilter(e.target.value as AmcStatus | "")}
          >
            <option value="">All statuses</option>
            {amcStatuses.map((s) => (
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
            ? "Loading AMC contracts…"
            : hasActiveFilters
              ? `Showing ${contracts.length} of ${summary.total} contracts`
              : `${summary.total} ${summary.total === 1 ? "contract" : "contracts"}`}
        </p>

        {loadError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load AMC contracts: {loadError}{" "}
            <button type="button" className="font-medium underline" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading AMC contracts…</p>
        ) : (
          <DataTable
            columns={columns}
            rows={contracts}
            emptyMessage={
              summary.total === 0
                ? 'No AMC contracts yet. Click "+ Add contract" to create your first contract.'
                : "No matching AMC contracts. Change the search or filters."
            }
            renderActions={(c) => (
              <div className="inline-flex items-center justify-end gap-3">
                <Link to={`/amc/${encodeURIComponent(c.id)}`} className="font-medium text-brand hover:underline">
                  View
                </Link>
                <button
                  type="button"
                  className="text-emerald-700 hover:text-emerald-900 hover:underline"
                  onClick={() => setModalState({ open: true, mode: "renew", contract: c })}
                >
                  Renew
                </button>
                <button
                  type="button"
                  className="text-slate-700 hover:text-ink hover:underline"
                  onClick={() => setModalState({ open: true, mode: "edit", contract: c })}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="text-red-600 hover:text-red-800 hover:underline"
                  onClick={() => {
                    setDeleteError("");
                    setDeleteTarget(c);
                  }}
                >
                  Delete
                </button>
              </div>
            )}
          />
        )}
      </Card>

      {modalState.open && (
        <AmcFormModal
          mode={modalState.mode}
          contract={modalState.contract}
          customers={customers}
          products={products}
          onSave={handleSave}
          onRenew={handleRenew}
          onClose={() => setModalState({ open: false, mode: "create" })}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete AMC contract"
          message={`Delete "${deleteTarget.id}" (${deleteTarget.customerName})? This action cannot be undone.`}
          confirmLabel="Delete contract"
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
