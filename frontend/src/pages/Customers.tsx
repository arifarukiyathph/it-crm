import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import CustomerFormModal from "../components/customers/CustomerFormModal";
import { Card, ConfirmDialog, StatCard, StatusBadge, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { customerService } from "../services";
import {
  customerStatuses,
  customerTypes,
  type Customer,
  type CustomerFilters,
  type CustomerInput,
  type CustomerStatus,
  type CustomerType,
} from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";

type Notice = { tone: "success" | "error"; text: string };

const typeTone: Record<CustomerType, string> = {
  Individual: "bg-slate-100 text-slate-700",
  SMB: "bg-sky-100 text-sky-800",
  Enterprise: "bg-indigo-100 text-indigo-800",
  Government: "bg-amber-100 text-amber-800",
};

function compareCustomerIds(a: Customer, b: Customer): number {
  const numA = Number.parseInt(a.id.replace(/\D+/g, ""), 10);
  const numB = Number.parseInt(b.id.replace(/\D+/g, ""), 10);
  if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) {
    return numA - numB;
  }
  return a.id.localeCompare(b.id);
}

const columns: Column<Customer>[] = [
  {
    header: "Customer ID",
    cell: (c) => (
      <Link
        to={`/customers/${encodeURIComponent(c.id)}`}
        className="whitespace-nowrap font-mono text-xs font-medium text-brand hover:underline"
      >
        {c.id}
      </Link>
    ),
  },
  {
    header: "Customer",
    cell: (c) => (
      <div className="min-w-[160px]">
        <Link to={`/customers/${encodeURIComponent(c.id)}`} className="font-medium text-ink hover:text-brand hover:underline">
          {c.name}
        </Link>
        {c.companyName && <p className="text-xs text-slate-500">{c.companyName}</p>}
      </div>
    ),
  },
  {
    header: "Type",
    cell: (c) => (
      <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${typeTone[c.type]}`}>
        {c.type}
      </span>
    ),
  },
  {
    header: "Contact person",
    cell: (c) => (
      <div className="min-w-[150px]">
        <p className="text-ink">{c.contactPerson}</p>
        <p className="text-xs text-slate-500">{c.email}</p>
      </div>
    ),
  },
  {
    header: "Phone",
    cell: (c) => <span className="whitespace-nowrap tabular-nums text-slate-700">{c.phone}</span>,
  },
  {
    header: "GST number",
    cell: (c) =>
      c.gstNumber ? (
        <span className="whitespace-nowrap font-mono text-xs text-slate-700">{c.gstNumber}</span>
      ) : (
        <span className="whitespace-nowrap text-xs text-slate-400">Unregistered</span>
      ),
  },
  {
    header: "Status",
    cell: (c) => <StatusBadge status={c.status} />,
  },
];

export default function Customers() {
  const location = useLocation();
  const navigate = useNavigate();

  const [allCustomers, setAllCustomers] = useState<Customer[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<CustomerType | "">("");
  const [statusFilter, setStatusFilter] = useState<CustomerStatus | "">("");
  const [gstFilter, setGstFilter] = useState<"" | "registered" | "unregistered">("");

  const [formModal, setFormModal] = useState<{ open: boolean; customer?: Customer }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<Customer>();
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

  const loadData = useCallback(async (filters: CustomerFilters) => {
    try {
      setLoadError("");
      const [summaryRows, filteredRows] = await Promise.all([
        customerService.list(),
        customerService.list(filters),
      ]);
      setAllCustomers(summaryRows);
      setCustomers([...filteredRows].sort(compareCustomerIds));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load customers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData({ query, type: typeFilter, status: statusFilter, gst: gstFilter });
  }, [loadData, query, typeFilter, statusFilter, gstFilter]);

  const hasActiveFilters = Boolean(query.trim() || typeFilter || statusFilter || gstFilter);

  const clearFilters = () => {
    setQuery("");
    setTypeFilter("");
    setStatusFilter("");
    setGstFilter("");
  };

  const refresh = () => loadData({ query, type: typeFilter, status: statusFilter, gst: gstFilter });

  const handleSaveCustomer = async (input: CustomerInput) => {
    if (formModal.customer) {
      const updated = await customerService.update(formModal.customer.id, input);
      setNotice({ tone: "success", text: `Updated customer "${updated.name}" (${updated.id}).` });
    } else {
      const created = await customerService.create(input);
      setNotice({ tone: "success", text: `Added customer "${created.name}" (${created.id}).` });
    }
    setFormModal({ open: false });
    await refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await customerService.remove(deleteTarget.id);
      setNotice({ tone: "success", text: `Deleted customer "${deleteTarget.name}" (${deleteTarget.id}).` });
      setDeleteTarget(undefined);
      await refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete customer.");
    } finally {
      setDeleting(false);
    }
  };

  const totalCount = allCustomers.length;
  const activeCount = allCustomers.filter((c) => c.status === "Active").length;
  const gstCount = allCustomers.filter((c) => Boolean(c.gstNumber)).length;
  const enterpriseGovCount = allCustomers.filter((c) => c.type === "Enterprise" || c.type === "Government").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Customers</h1>
          <p className="text-sm text-slate-500">
            {useMock
              ? "Showing sample data · Manage customer accounts, contacts, and GST details"
              : "Manage customer accounts, contacts, and GST details"}
          </p>
        </div>
        <button
          type="button"
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
          onClick={() => setFormModal({ open: true })}
        >
          + Add customer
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
        <StatCard label="Total customers" value={String(totalCount)} note="All customer accounts" />
        <StatCard label="Active customers" value={String(activeCount)} note="Currently active accounts" />
        <StatCard label="Enterprise & Gov" value={String(enterpriseGovCount)} note="Key institutional accounts" />
        <StatCard label="GST registered" value={String(gstCount)} note="Valid GSTIN on record" />
      </div>

      <Card title="Customer directory">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search name, company, contact, email, GST…"
            aria-label="Search customers"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className={fieldClass}
            aria-label="Filter by customer type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as CustomerType | "")}
          >
            <option value="">All types</option>
            {customerTypes.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <select
            className={fieldClass}
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as CustomerStatus | "")}
          >
            <option value="">All statuses</option>
            {customerStatuses.map((s) => (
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
            ? "Loading customers…"
            : hasActiveFilters
              ? `Showing ${customers.length} of ${totalCount} customers`
              : `${totalCount} ${totalCount === 1 ? "customer" : "customers"}`}
        </p>

        {loadError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load customers: {loadError}{" "}
            <button type="button" className="font-medium underline" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading customers…</p>
        ) : (
          <DataTable
            columns={columns}
            rows={customers}
            emptyMessage={
              totalCount === 0
                ? 'No customers yet. Click "+ Add customer" to create your first record.'
                : "No matching customers. Change the search or filters."
            }
            renderActions={(c) => (
              <div className="inline-flex items-center justify-end gap-3">
                <Link to={`/customers/${encodeURIComponent(c.id)}`} className="font-medium text-brand hover:underline">
                  View
                </Link>
                <button
                  type="button"
                  className="text-slate-700 hover:text-ink hover:underline"
                  onClick={() => setFormModal({ open: true, customer: c })}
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

      {formModal.open && (
        <CustomerFormModal
          customer={formModal.customer}
          onSave={handleSaveCustomer}
          onClose={() => setFormModal({ open: false })}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete customer"
          message={`Delete "${deleteTarget.name}" (${deleteTarget.id})? This action cannot be undone.`}
          confirmLabel="Delete customer"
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
