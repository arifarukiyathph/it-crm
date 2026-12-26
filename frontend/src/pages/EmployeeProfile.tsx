import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import EmployeeFormModal from "../components/employees/EmployeeFormModal";
import { PriorityBadge } from "../components/services/PriorityBadge";
import { Card, ConfirmDialog, StatusBadge } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { employeeService, serviceRequestService } from "../services";
import type { Employee, EmployeeInput, ServiceRequest } from "../types";

const assignedColumns: Column<ServiceRequest>[] = [
  {
    header: "Request ID",
    cell: (r) => (
      <Link to={`/services/${encodeURIComponent(r.id)}`} className="font-mono text-xs font-semibold text-brand hover:underline">
        {r.id}
      </Link>
    ),
  },
  { header: "Customer", cell: (r) => r.customerName },
  { header: "Category", cell: (r) => r.category },
  { header: "Priority", cell: (r) => <PriorityBadge priority={r.priority} /> },
  { header: "Date", cell: (r) => <span className="tabular-nums text-slate-700">{r.date}</span> },
  { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
];

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-b border-slate-100 py-2.5 last:border-0 sm:grid sm:grid-cols-3 sm:gap-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink sm:col-span-2 sm:mt-0">{value}</dd>
    </div>
  );
}

export default function EmployeeProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [employee, setEmployee] = useState<Employee>();
  const [assignedRequests, setAssignedRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const loadData = useCallback(async () => {
    if (!id) {
      setError("Invalid employee ID.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [emp, allRequests] = await Promise.all([
        employeeService.getById(id),
        serviceRequestService.list(),
      ]);
      setEmployee(emp);
      setAssignedRequests(
        allRequests.filter(
          (r) => r.technicianName.trim().toLowerCase() === emp.name.trim().toLowerCase(),
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load employee profile.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSave = async (input: EmployeeInput) => {
    if (!employee) return;
    await employeeService.update(employee.id, input);
    setEditOpen(false);
    setNotice("Employee details updated successfully.");
    await loadData();
  };

  const handleDelete = async () => {
    if (!employee) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await employeeService.remove(employee.id);
      navigate("/employees", {
        replace: true,
        state: {
          notice: {
            tone: "success",
            text: `Deleted employee "${employee.name}" (${employee.id}).`,
          },
        },
      });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete employee.");
      setDeleting(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading employee profile…</p>;

  if (error || !employee) {
    return (
      <div className="space-y-4">
        <Link to="/employees" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to employees
        </Link>
        <Card>
          <p role="alert" className="text-sm text-red-700">{error || "Employee not found."}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <Link to="/employees" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to employees
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{employee.name}</h1>
            <StatusBadge status={employee.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Employee ID: <span className="font-mono font-medium text-ink">{employee.id}</span> ·{" "}
            {employee.role} · {employee.department}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
            onClick={() => setEditOpen(true)}
          >
            Edit employee
          </button>
          <button
            type="button"
            className="rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
            onClick={() => {
              setDeleteError("");
              setDeleteOpen(true);
            }}
          >
            Delete
          </button>
        </div>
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

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Employment details">
          <dl>
            <DetailRow label="Employee ID" value={<span className="font-mono font-medium">{employee.id}</span>} />
            <DetailRow label="Full name" value={employee.name} />
            <DetailRow label="Role" value={employee.role} />
            <DetailRow label="Department" value={employee.department} />
            <DetailRow label="Joining date" value={<span className="tabular-nums">{employee.joiningDate}</span>} />
          </dl>
        </Card>

        <Card title="Contact & status">
          <dl>
            <DetailRow
              label="Phone"
              value={
                <a href={`tel:${employee.phone.replace(/\s+/g, "")}`} className="tabular-nums text-brand hover:underline">
                  {employee.phone}
                </a>
              }
            />
            <DetailRow
              label="Email"
              value={
                <a href={`mailto:${employee.email}`} className="text-brand hover:underline">
                  {employee.email}
                </a>
              }
            />
            <DetailRow label="Status" value={<StatusBadge status={employee.status} />} />
            <DetailRow label="Last updated" value={<span className="tabular-nums">{employee.updatedAt}</span>} />
          </dl>
        </Card>
      </div>

      <Card title={`Assigned service requests (${assignedRequests.length})`}>
        <DataTable
          columns={assignedColumns}
          rows={assignedRequests}
          emptyMessage="No service requests assigned to this employee."
          renderActions={(r) => (
            <Link to={`/services/${encodeURIComponent(r.id)}`} className="font-medium text-brand hover:underline">
              View
            </Link>
          )}
        />
      </Card>

      {editOpen && (
        <EmployeeFormModal
          employee={employee}
          onSave={handleSave}
          onClose={() => setEditOpen(false)}
        />
      )}

      {deleteOpen && (
        <ConfirmDialog
          title="Delete employee"
          message={`Delete "${employee.name}" (${employee.id})? Employees with assigned service requests cannot be deleted.`}
          confirmLabel="Delete employee"
          busy={deleting}
          error={deleteError}
          onConfirm={() => void handleDelete()}
          onCancel={() => {
            if (!deleting) {
              setDeleteError("");
              setDeleteOpen(false);
            }
          }}
        />
      )}
    </div>
  );
}
