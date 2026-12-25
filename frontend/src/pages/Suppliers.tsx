import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import SupplierFormModal from "../components/suppliers/SupplierFormModal";
import { Card, ConfirmDialog, StatCard, StatusBadge, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { supplierService } from "../services";
import {
  supplierStatuses,
  type Supplier,
  type SupplierFilters,
  type SupplierInput,
  type SupplierStatus,
} from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";

type Notice = { tone: "success" | "error"; text: string };

function compareSupplierIds(a: Supplier, b: Supplier): number {
  const numA = Number.parseInt(a.id.replace(/\D+/g, ""), 10);
  const numB = Number.parseInt(b.id.replace(/\D+/g, ""), 10);
  if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) {
    return numA - numB;
  }
  return a.id.localeCompare(b.id);
}

const columns: Column<Supplier>[] = [
  {
    header: "Supplier ID",
    cell: (s) => (
      <Link
        to={`/suppliers/${encodeURIComponent(s.id)}`}
        className="whitespace-nowrap font-mono text-xs font-medium text-brand hover:underline"
      >
        {s.id}
      </Link>
    ),
  },
  {
    header: "Company name",
    cell: (s) => (
      <div className="min-w-[180px]">
        <Link
          to={`/suppliers/${encodeURIComponent(s.id)}`}
          className="font-medium text-ink hover:text-brand hover:underline"
        >
          {s.companyName}
        </Link>
      </div>
    ),
  },
  {
    header: "Contact person",
    cell: (s) => (
      <div className="min-w-[150px]">
        <p className="text-ink">{s.contactPerson}</p>
        <p className="text-xs text-slate-500">{s.email}</p>
      </div>
    ),
  },
  {
    header: "Phone",
    cell: (s) => <span className="whitespace-nowrap tabular-nums text-slate-700">{s.phone}</span>,
  },
  {
    header: "GST number",
    cell: (s) =>
      s.gstNumber ? (
        <span className="whitespace-nowrap font-mono text-xs text-slate-700">{s.gstNumber}</span>
      ) : (
        <span className="whitespace-nowrap text-xs text-slate-400">Unregistered</span>
      ),
  },
  {
    header: "Status",
    cell: (s) => <StatusBadge status={s.status} />,
  },
];

export default function Suppliers() {
  const location = useLocation();
  const navigate = useNavigate();

  const [allSuppliers, setAllSuppliers] = useState<Supplier[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<SupplierStatus | "">("");
  const [gstFilter, setGstFilter] = useState<"" | "registered" | "unregistered">("");

  const [formModal, setFormModal] = useState<{ open: boolean; supplier?: Supplier }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<Supplier>();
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

  const loadData = useCallback(async (filters: SupplierFilters) => {
    try {
      setLoadError("");
      const [summaryRows, filteredRows] = await Promise.all([
        supplierService.list(),
        supplierService.list(filters),
      ]);
      setAllSuppliers(summaryRows);
      setSuppliers([...filteredRows].sort(compareSupplierIds));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load suppliers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData({ query, status: statusFilter, gst: gstFilter });
  }, [loadData, query, statusFilter, gstFilter]);

  const hasActiveFilters = Boolean(query.trim() || statusFilter || gstFilter);

  const clearFilters = () => {
    setQuery("");
    setStatusFilter("");
    setGstFilter("");
  };

  const refresh = () => loadData({ query, status: statusFilter, gst: gstFilter });

  const handleSaveSupplier = async (input: SupplierInput) => {
    if (formModal.supplier) {
      const updated = await supplierService.update(formModal.supplier.id, input);
      setNotice({ tone: "success", text: `Updated supplier "${updated.companyName}" (${updated.id}).` });
    } else {
      const created = await supplierService.create(input);
      setNotice({ tone: "success", text: `Added supplier "${created.companyName}" (${created.id}).` });
    }
    setFormModal({ open: false });
    await refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await supplierService.remove(deleteTarget.id);
      setNotice({ tone: "success", text: `Deleted supplier "${deleteTarget.companyName}" (${deleteTarget.id}).` });
      setDeleteTarget(undefined);
      await refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete supplier.");
    } finally {
      setDeleting(false);
    }
  };

  const totalCount = allSuppliers.length;
  const activeCount = allSuppliers.filter((s) => s.status === "Active").length;
  const inactiveCount = allSuppliers.filter((s) => s.status === "Inactive").length;
  const gstCount = allSuppliers.filter((s) => Boolean(s.gstNumber)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Suppliers</h1>
          <p className="text-sm text-slate-500">
            {useMock
              ? "Showing sample data · Manage vendor accounts, contacts, and GST details"
              : "Manage vendor accounts, contacts, and GST details"}
          </p>
        </div>
        <button
          type="button"
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
          onClick={() => setFormModal({ open: true })}
        >
          + Add supplier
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
        <StatCard label="Total suppliers" value={String(totalCount)} note="All vendor accounts" />
        <StatCard label="Active suppliers" value={String(activeCount)} note="Currently active vendors" />
        <StatCard label="Inactive suppliers" value={String(inactiveCount)} note="Paused or archived" />
        <StatCard label="GST registered" value={String(gstCount)} note="Valid GSTIN on record" />
      </div>

      <Card title="Supplier directory">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search ID, company, contact, email, GST…"
            aria-label="Search suppliers"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className={fieldClass}
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as SupplierStatus | "")}
          >
            <option value="">All statuses</option>
            {supplierStatuses.map((s) => (
              <option key={s} value={s}>{s}</option>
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
            ? "Loading suppliers…"
            : hasActiveFilters
              ? `Showing ${suppliers.length} of ${totalCount} suppliers`
              : `${totalCount} ${totalCount === 1 ? "supplier" : "suppliers"}`}
        </p>

        {loadError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load suppliers: {loadError}{" "}
            <button type="button" className="font-medium underline" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading suppliers…</p>
        ) : (
          <DataTable
            columns={columns}
            rows={suppliers}
            emptyMessage={
              totalCount === 0
                ? 'No suppliers yet. Click "+ Add supplier" to create your first record.'
                : "No matching suppliers. Change the search or filters."
            }
            renderActions={(s) => (
              <div className="inline-flex items-center justify-end gap-3">
                <Link to={`/suppliers/${encodeURIComponent(s.id)}`} className="font-medium text-brand hover:underline">
                  View
                </Link>
                <button
                  type="button"
                  className="text-slate-700 hover:text-ink hover:underline"
                  onClick={() => setFormModal({ open: true, supplier: s })}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="text-red-600 hover:text-red-800 hover:underline"
                  onClick={() => {
                    setDeleteError("");
                    setDeleteTarget(s);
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
        <SupplierFormModal
          supplier={formModal.supplier}
          onSave={handleSaveSupplier}
          onClose={() => setFormModal({ open: false })}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete supplier"
          message={`Delete "${deleteTarget.companyName}" (${deleteTarget.id})? This action cannot be undone.`}
          confirmLabel="Delete supplier"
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
