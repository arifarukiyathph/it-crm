import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { PriorityBadge } from "../components/services/PriorityBadge";
import ServiceRequestFormModal from "../components/services/ServiceRequestFormModal";
import { Card, ConfirmDialog, StatCard, StatusBadge, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { customerService, employeeService, serviceRequestService } from "../services";
import {
  categories,
  servicePriorities,
  statuses,
  type Customer,
  type Employee,
  type ServiceCategory,
  type ServicePriority,
  type ServiceRequest,
  type ServiceRequestFilters,
  type ServiceRequestInput,
  type ServiceStatus,
} from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";

type Notice = { tone: "success" | "error"; text: string };

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

const columns: Column<ServiceRequest>[] = [
  {
    header: "Request ID",
    cell: (r) => (
      <Link
        to={`/services/${encodeURIComponent(r.id)}`}
        className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline"
      >
        {r.id}
      </Link>
    ),
  },
  {
    header: "Customer",
    cell: (r) => (
      <div className="min-w-[150px]">
        {r.customerExists !== false ? (
          <Link
            to={`/customers/${encodeURIComponent(r.customerId)}`}
            className="font-medium text-ink hover:text-brand hover:underline"
          >
            {r.customerName}
          </Link>
        ) : (
          <span className="text-slate-500">{r.customerName}</span>
        )}
        <p className="font-mono text-xs text-slate-500">{r.customerId}</p>
      </div>
    ),
  },
  {
    header: "Category",
    cell: (r) => <span className="whitespace-nowrap text-slate-700">{r.category}</span>,
  },
  {
    header: "Priority",
    cell: (r) => <PriorityBadge priority={r.priority} />,
  },
  {
    header: "Technician",
    cell: (r) => <span className="whitespace-nowrap text-slate-700">{r.technicianName}</span>,
  },
  {
    header: "Date",
    cell: (r) => <span className="whitespace-nowrap tabular-nums text-slate-700">{r.date}</span>,
  },
  {
    header: "Charge",
    className: "text-right",
    cell: (r) => <span className="whitespace-nowrap tabular-nums text-ink">{inr(r.serviceCharge)}</span>,
  },
  {
    header: "Status",
    cell: (r) => <StatusBadge status={r.status} />,
  },
];

export default function Services() {
  const location = useLocation();
  const navigate = useNavigate();

  const [allRequests, setAllRequests] = useState<ServiceRequest[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [activeEmployees, setActiveEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [query, setQuery] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ServiceCategory | "">("");
  const [priorityFilter, setPriorityFilter] = useState<ServicePriority | "">("");
  const [statusFilter, setStatusFilter] = useState<ServiceStatus | "">("");

  const [formModal, setFormModal] = useState<{ open: boolean; request?: ServiceRequest }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<ServiceRequest>();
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

  const loadData = useCallback(async (filters: ServiceRequestFilters) => {
    try {
      setLoadError("");
      const [summaryRows, filteredRows, customerRows, employeeRows] = await Promise.all([
        serviceRequestService.list(),
        serviceRequestService.list(filters),
        customerService.list(),
        employeeService.list({ status: "Active" }),
      ]);
      setAllRequests(summaryRows);
      setRequests(filteredRows);
      setCustomers(customerRows);
      setActiveEmployees(employeeRows);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load service requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData({
      query,
      customerId: customerFilter,
      category: categoryFilter,
      priority: priorityFilter,
      status: statusFilter,
    });
  }, [loadData, query, customerFilter, categoryFilter, priorityFilter, statusFilter]);

  const refresh = () =>
    loadData({
      query,
      customerId: customerFilter,
      category: categoryFilter,
      priority: priorityFilter,
      status: statusFilter,
    });

  const hasActiveFilters = Boolean(
    query.trim() || customerFilter || categoryFilter || priorityFilter || statusFilter,
  );

  const clearFilters = () => {
    setQuery("");
    setCustomerFilter("");
    setCategoryFilter("");
    setPriorityFilter("");
    setStatusFilter("");
  };

  const handleSave = async (input: ServiceRequestInput) => {
    if (formModal.request) {
      const updated = await serviceRequestService.update(formModal.request.id, input);
      setNotice({ tone: "success", text: `Updated service request "${updated.id}".` });
    } else {
      const created = await serviceRequestService.create(input);
      setNotice({ tone: "success", text: `Added service request "${created.id}".` });
    }
    setFormModal({ open: false });
    await refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await serviceRequestService.remove(deleteTarget.id);
      setNotice({ tone: "success", text: `Deleted service request "${deleteTarget.id}".` });
      setDeleteTarget(undefined);
      await refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete service request.");
    } finally {
      setDeleting(false);
    }
  };

  const totalCount = allRequests.length;
  const openCount = allRequests.filter((r) => r.status === "Open").length;
  const inProgressCount = allRequests.filter((r) => r.status === "In progress").length;
  const completedCount = allRequests.filter((r) => r.status === "Completed").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Services</h1>
          <p className="text-sm text-slate-500">
            {useMock
              ? "Showing sample data · Manage customer service requests, technicians, and charges"
              : "Manage customer service requests, technicians, and charges"}
          </p>
        </div>
        <button
          type="button"
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90 disabled:opacity-60"
          disabled={!customers.length}
          title={!customers.length ? "Add at least one customer first" : undefined}
          onClick={() => setFormModal({ open: true })}
        >
          + Add request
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
        <StatCard label="Total requests" value={String(totalCount)} note="All service tickets" />
        <StatCard label="Open" value={String(openCount)} note="Awaiting technician action" />
        <StatCard label="In progress" value={String(inProgressCount)} note="Currently being worked on" />
        <StatCard label="Completed" value={String(completedCount)} note="Closed service jobs" />
      </div>

      <Card title="Service requests">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search SR ID, customer, technician, issue…"
            aria-label="Search service requests"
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
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ServiceCategory | "")}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            className={fieldClass}
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as ServicePriority | "")}
          >
            <option value="">All priorities</option>
            {servicePriorities.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <select
            className={fieldClass}
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ServiceStatus | "")}
          >
            <option value="">All statuses</option>
            {statuses.map((s) => (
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
            ? "Loading service requests…"
            : hasActiveFilters
              ? `Showing ${requests.length} of ${totalCount} requests`
              : `${totalCount} ${totalCount === 1 ? "request" : "requests"}`}
        </p>

        {loadError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load service requests: {loadError}{" "}
            <button type="button" className="font-medium underline" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading service requests…</p>
        ) : (
          <DataTable
            columns={columns}
            rows={requests}
            emptyMessage={
              totalCount === 0
                ? 'No service requests yet. Click "+ Add request" to log your first ticket.'
                : "No matching service requests. Change the search or filters."
            }
            renderActions={(r) => (
              <div className="inline-flex items-center justify-end gap-3">
                <Link to={`/services/${encodeURIComponent(r.id)}`} className="font-medium text-brand hover:underline">
                  View
                </Link>
                <button
                  type="button"
                  className="text-slate-700 hover:text-ink hover:underline"
                  onClick={() => setFormModal({ open: true, request: r })}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="text-red-600 hover:text-red-800 hover:underline"
                  onClick={() => {
                    setDeleteError("");
                    setDeleteTarget(r);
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
        <ServiceRequestFormModal
          request={formModal.request}
          customers={customers}
          activeEmployees={activeEmployees}
          onSave={handleSave}
          onClose={() => setFormModal({ open: false })}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete service request"
          message={`Delete "${deleteTarget.id}" (${deleteTarget.customerName})? This action cannot be undone.`}
          confirmLabel="Delete request"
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
