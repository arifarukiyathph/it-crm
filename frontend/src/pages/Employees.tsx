import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import EmployeeFormModal from "../components/employees/EmployeeFormModal";
import { Card, ConfirmDialog, StatCard, StatusBadge, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { employeeService } from "../services";
import {
  employeeDepartments,
  employeeStatuses,
  type Employee,
  type EmployeeDepartment,
  type EmployeeFilters,
  type EmployeeInput,
  type EmployeeStatus,
} from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";

type Notice = { tone: "success" | "error"; text: string };

const columns: Column<Employee>[] = [
  {
    header: "Employee ID",
    cell: (e) => (
      <Link
        to={`/employees/${encodeURIComponent(e.id)}`}
        className="whitespace-nowrap font-mono text-xs font-semibold text-brand hover:underline"
      >
        {e.id}
      </Link>
    ),
  },
  {
    header: "Name",
    cell: (e) => (
      <div className="min-w-[150px]">
        <Link
          to={`/employees/${encodeURIComponent(e.id)}`}
          className="font-medium text-ink hover:text-brand hover:underline"
        >
          {e.name}
        </Link>
        <p className="text-xs text-slate-500">{e.email}</p>
      </div>
    ),
  },
  {
    header: "Role",
    cell: (e) => <span className="whitespace-nowrap text-slate-700">{e.role}</span>,
  },
  {
    header: "Department",
    cell: (e) => <span className="whitespace-nowrap text-slate-700">{e.department}</span>,
  },
  {
    header: "Phone",
    cell: (e) => <span className="whitespace-nowrap tabular-nums text-slate-700">{e.phone}</span>,
  },
  {
    header: "Joined",
    cell: (e) => <span className="whitespace-nowrap tabular-nums text-slate-700">{e.joiningDate}</span>,
  },
  {
    header: "Status",
    cell: (e) => <StatusBadge status={e.status} />,
  },
];

export default function Employees() {
  const location = useLocation();
  const navigate = useNavigate();

  const [allEmployees, setAllEmployees] = useState<Employee[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [query, setQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState<EmployeeDepartment | "">("");
  const [statusFilter, setStatusFilter] = useState<EmployeeStatus | "">("");

  const [formModal, setFormModal] = useState<{ open: boolean; employee?: Employee }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<Employee>();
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

  const loadData = useCallback(async (filters: EmployeeFilters) => {
    try {
      setLoadError("");
      const [summaryRows, filteredRows] = await Promise.all([
        employeeService.list(),
        employeeService.list(filters),
      ]);
      setAllEmployees(summaryRows);
      setEmployees(filteredRows);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load employees.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData({ query, department: departmentFilter, status: statusFilter });
  }, [loadData, query, departmentFilter, statusFilter]);

  const refresh = () => loadData({ query, department: departmentFilter, status: statusFilter });

  const hasActiveFilters = Boolean(query.trim() || departmentFilter || statusFilter);
  const clearFilters = () => {
    setQuery("");
    setDepartmentFilter("");
    setStatusFilter("");
  };

  const handleSave = async (input: EmployeeInput) => {
    if (formModal.employee) {
      const updated = await employeeService.update(formModal.employee.id, input);
      setNotice({ tone: "success", text: `Updated employee "${updated.name}" (${updated.id}).` });
    } else {
      const created = await employeeService.create(input);
      setNotice({ tone: "success", text: `Added employee "${created.name}" (${created.id}).` });
    }
    setFormModal({ open: false });
    await refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await employeeService.remove(deleteTarget.id);
      setNotice({ tone: "success", text: `Deleted employee "${deleteTarget.name}" (${deleteTarget.id}).` });
      setDeleteTarget(undefined);
      await refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete employee.");
    } finally {
      setDeleting(false);
    }
  };

  const totalCount = allEmployees.length;
  const activeCount = allEmployees.filter((e) => e.status === "Active").length;
  const inactiveCount = allEmployees.filter((e) => e.status === "Inactive").length;
  const deptCount = new Set(allEmployees.map((e) => e.department)).size;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Employees</h1>
          <p className="text-sm text-slate-500">
            {useMock
              ? "Showing sample data · Manage staff profiles, roles, departments, and technician assignments"
              : "Manage staff profiles, roles, departments, and technician assignments"}
          </p>
        </div>
        <button
          type="button"
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
          onClick={() => setFormModal({ open: true })}
        >
          + Add employee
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
        <StatCard label="Total employees" value={String(totalCount)} note="All staff records" />
        <StatCard label="Active employees" value={String(activeCount)} note="Available for assignment" />
        <StatCard label="Inactive employees" value={String(inactiveCount)} note="Not assigned to new requests" />
        <StatCard label="Departments" value={String(deptCount)} note="Represented teams" />
      </div>

      <Card title="Employee directory">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search ID, name, role, email, phone…"
            aria-label="Search employees"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className={fieldClass}
            aria-label="Filter by department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value as EmployeeDepartment | "")}
          >
            <option value="">All departments</option>
            {employeeDepartments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select
            className={fieldClass}
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as EmployeeStatus | "")}
          >
            <option value="">All statuses</option>
            {employeeStatuses.map((s) => (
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
            ? "Loading employees…"
            : hasActiveFilters
              ? `Showing ${employees.length} of ${totalCount} employees`
              : `${totalCount} ${totalCount === 1 ? "employee" : "employees"}`}
        </p>

        {loadError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load employees: {loadError}{" "}
            <button type="button" className="font-medium underline" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading employees…</p>
        ) : (
          <DataTable
            columns={columns}
            rows={employees}
            emptyMessage={
              totalCount === 0
                ? 'No employees yet. Click "+ Add employee" to add your first staff record.'
                : "No matching employees. Change the search or filters."
            }
            renderActions={(e) => (
              <div className="inline-flex items-center justify-end gap-3">
                <Link to={`/employees/${encodeURIComponent(e.id)}`} className="font-medium text-brand hover:underline">
                  View
                </Link>
                <button
                  type="button"
                  className="text-slate-700 hover:text-ink hover:underline"
                  onClick={() => setFormModal({ open: true, employee: e })}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="text-red-600 hover:text-red-800 hover:underline"
                  onClick={() => {
                    setDeleteError("");
                    setDeleteTarget(e);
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
        <EmployeeFormModal
          employee={formModal.employee}
          onSave={handleSave}
          onClose={() => setFormModal({ open: false })}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete employee"
          message={`Delete "${deleteTarget.name}" (${deleteTarget.id})? Employees with assigned service requests cannot be deleted.`}
          confirmLabel="Delete employee"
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
