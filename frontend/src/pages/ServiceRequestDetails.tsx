import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PriorityBadge } from "../components/services/PriorityBadge";
import ServiceRequestFormModal from "../components/services/ServiceRequestFormModal";
import { Card, ConfirmDialog, StatusBadge } from "../components/ui";
import { customerService, employeeService, serviceRequestService } from "../services";
import type { Customer, Employee, ServiceRequest, ServiceRequestInput } from "../types";

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-b border-slate-100 py-2.5 last:border-0 sm:grid sm:grid-cols-3 sm:gap-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink sm:col-span-2 sm:mt-0">{value}</dd>
    </div>
  );
}

export default function ServiceRequestDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [request, setRequest] = useState<ServiceRequest>();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [activeEmployees, setActiveEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const loadData = useCallback(async () => {
    if (!id) {
      setError("Invalid service request ID.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [req, customerRows, employeeRows] = await Promise.all([
        serviceRequestService.getById(id),
        customerService.list(),
        employeeService.list({ status: "Active" }),
      ]);
      setRequest(req);
      setCustomers(customerRows);
      setActiveEmployees(employeeRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load service request.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSave = async (input: ServiceRequestInput) => {
    if (!request) return;
    const updated = await serviceRequestService.update(request.id, input);
    setRequest(updated);
    setEditOpen(false);
    setNotice("Service request updated successfully.");
  };

  const handleDelete = async () => {
    if (!request) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await serviceRequestService.remove(request.id);
      navigate("/services", {
        replace: true,
        state: {
          notice: {
            tone: "success",
            text: `Deleted service request "${request.id}".`,
          },
        },
      });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete service request.");
      setDeleting(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading service request…</p>;

  if (error || !request) {
    return (
      <div className="space-y-4">
        <Link to="/services" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to services
        </Link>
        <Card>
          <p role="alert" className="text-sm text-red-700">{error || "Service request not found."}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <Link to="/services" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to services
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{request.id}</h1>
            <StatusBadge status={request.status} />
            <PriorityBadge priority={request.priority} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Customer:{" "}
            {request.customerExists !== false ? (
              <Link to={`/customers/${encodeURIComponent(request.customerId)}`} className="font-medium text-brand hover:underline">
                {request.customerName}
              </Link>
            ) : (
              request.customerName
            )}{" "}
            (<span className="font-mono">{request.customerId}</span>) · {request.date}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
            onClick={() => setEditOpen(true)}
          >
            Edit request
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
        <Card title="Service details">
          <dl>
            <DetailRow label="Request ID" value={<span className="font-mono font-medium">{request.id}</span>} />
            <DetailRow label="Category" value={request.category} />
            <DetailRow label="Priority" value={<PriorityBadge priority={request.priority} />} />
            <DetailRow label="Technician" value={request.technicianName} />
            <DetailRow label="Request date" value={<span className="tabular-nums">{request.date}</span>} />
            <DetailRow label="Service charge" value={<span className="font-semibold tabular-nums">{inr(request.serviceCharge)}</span>} />
          </dl>
        </Card>

        <Card title="Customer & status">
          <dl>
            <DetailRow label="Customer ID" value={<span className="font-mono font-medium">{request.customerId}</span>} />
            <DetailRow
              label="Customer name"
              value={
                request.customerExists !== false ? (
                  <Link to={`/customers/${encodeURIComponent(request.customerId)}`} className="text-brand hover:underline">
                    {request.customerName}
                  </Link>
                ) : (
                  <span className="text-slate-500">{request.customerName}</span>
                )
              }
            />
            <DetailRow label="Status" value={<StatusBadge status={request.status} />} />
            <DetailRow label="Created on" value={<span className="tabular-nums">{request.createdAt ?? request.date}</span>} />
            <DetailRow label="Last updated" value={<span className="tabular-nums">{request.updatedAt ?? request.date}</span>} />
          </dl>
        </Card>
      </div>

      <Card title="Problem description">
        <p className="whitespace-pre-line text-sm text-ink">{request.description}</p>
      </Card>

      {editOpen && (
        <ServiceRequestFormModal
          request={request}
          customers={customers}
          activeEmployees={activeEmployees}
          onSave={handleSave}
          onClose={() => setEditOpen(false)}
        />
      )}

      {deleteOpen && (
        <ConfirmDialog
          title="Delete service request"
          message={`Delete "${request.id}"? You will be redirected back to the services list.`}
          confirmLabel="Delete request"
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
