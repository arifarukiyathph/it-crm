import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AmcStatusBadge } from "../components/amc/AmcStatusBadge";
import { WarrantyStatusBadge } from "../components/warranty/WarrantyBadges";
import CustomerFormModal from "../components/customers/CustomerFormModal";
import { Card, ConfirmDialog, Modal, StatusBadge } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { amcService, customerService, dashboardService, warrantyService } from "../services";
import type { AmcContract, Customer, CustomerInput, CustomerType, ServiceRequest, Warranty } from "../types";

const warrantyColumns: Column<Warranty>[] = [
  {
    header: "Warranty ID",
    cell: (w) => (
      <Link to={`/warranty/${encodeURIComponent(w.id)}`} className="font-mono text-xs font-semibold text-brand hover:underline">
        {w.id}
      </Link>
    ),
  },
  { header: "Product", cell: (w) => w.productName },
  { header: "Sale", cell: (w) => <span className="font-mono text-xs text-slate-600">{w.saleId}</span> },
  {
    header: "Period",
    cell: (w) => <span className="whitespace-nowrap tabular-nums text-slate-700">{w.startDate} to {w.endDate}</span>,
  },
  { header: "Status", cell: (w) => <WarrantyStatusBadge status={w.status} /> },
];

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

const amcColumns: Column<AmcContract>[] = [
  {
    header: "AMC ID",
    cell: (c) => (
      <Link to={`/amc/${encodeURIComponent(c.id)}`} className="font-mono text-xs font-semibold text-brand hover:underline">
        {c.id}
      </Link>
    ),
  },
  {
    header: "Period",
    cell: (c) => <span className="whitespace-nowrap tabular-nums text-slate-700">{c.startDate} to {c.endDate}</span>,
  },
  {
    header: "Products",
    cell: (c) => <span className="tabular-nums text-slate-700">{c.coveredProducts.length}</span>,
  },
  {
    header: "Amount",
    className: "text-right",
    cell: (c) => <span className="whitespace-nowrap tabular-nums text-ink">{inr(c.amount)}</span>,
  },
  {
    header: "Status",
    cell: (c) => <AmcStatusBadge status={c.status} />,
  },
];

const requestColumns: Column<ServiceRequest>[] = [
  { header: "Request", cell: (r) => <span className="font-mono text-xs font-medium">{r.id}</span> },
  { header: "Category", cell: (r) => r.category },
  { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
  { header: "Date", cell: (r) => <span className="tabular-nums">{r.date}</span> },
];

const typeTone: Record<CustomerType, string> = {
  Individual: "bg-slate-100 text-slate-700",
  SMB: "bg-sky-100 text-sky-800",
  Enterprise: "bg-indigo-100 text-indigo-800",
  Government: "bg-amber-100 text-amber-800",
};

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-b border-slate-100 py-2.5 last:border-0 sm:grid sm:grid-cols-3 sm:gap-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink sm:col-span-2 sm:mt-0">{value}</dd>
    </div>
  );
}

export default function CustomerProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [customer, setCustomer] = useState<Customer>();
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState("");
  const [contracts, setContracts] = useState<AmcContract[]>([]);
  const [contractsLoading, setContractsLoading] = useState(true);
  const [contractsError, setContractsError] = useState("");
  const [warranties, setWarranties] = useState<Warranty[]>([]);
  const [warrantiesLoading, setWarrantiesLoading] = useState(true);
  const [warrantiesError, setWarrantiesError] = useState("");
  const [selectedRequest, setSelectedRequest] = useState<ServiceRequest>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const loadCustomer = useCallback(async () => {
    if (!id) {
      setError("Invalid customer ID.");
      setLoading(false);
      setRequestsLoading(false);
      setContractsLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    setRequestsLoading(true);
    setRequestsError("");
    setContractsLoading(true);
    setContractsError("");
    setWarrantiesLoading(true);
    setWarrantiesError("");
    try {
      const data = await customerService.getById(id);
      setCustomer(data);
      const [reqResult, amcResult, warResult] = await Promise.allSettled([
        dashboardService.getServiceRequestsByCustomer(data.id),
        amcService.list({ customerId: data.id }),
        warrantyService.list({ customerId: data.id }),
      ]);
      if (reqResult.status === "fulfilled") {
        setRequests(reqResult.value);
      } else {
        setRequestsError(reqResult.reason instanceof Error ? reqResult.reason.message : "Could not load service requests.");
      }
      setRequestsLoading(false);

      if (amcResult.status === "fulfilled") {
        setContracts(amcResult.value);
      } else {
        setContractsError(amcResult.reason instanceof Error ? amcResult.reason.message : "Could not load AMC contracts.");
      }
      setContractsLoading(false);

      if (warResult.status === "fulfilled") {
        setWarranties(warResult.value);
      } else {
        setWarrantiesError(warResult.reason instanceof Error ? warResult.reason.message : "Could not load warranties.");
      }
      setWarrantiesLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load customer profile.");
      setRequestsLoading(false);
      setContractsLoading(false);
      setWarrantiesLoading(false);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadCustomer();
  }, [loadCustomer]);

  const handleSave = async (input: CustomerInput) => {
    if (!customer) return;
    const updated = await customerService.update(customer.id, input);
    setCustomer(updated);
    setEditOpen(false);
    setNotice("Customer details updated successfully.");
  };

  const handleDelete = async () => {
    if (!customer) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await customerService.remove(customer.id);
      navigate("/customers", {
        replace: true,
        state: {
          notice: {
            tone: "success",
            text: `Deleted customer "${customer.name}" (${customer.id}).`,
          },
        },
      });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete customer.");
      setDeleting(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading customer profile…</p>;
  }

  if (error || !customer) {
    return (
      <div className="space-y-4">
        <Link to="/customers" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to customers
        </Link>
        <Card>
          <p role="alert" className="text-sm text-red-700">{error || "Customer not found."}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <Link to="/customers" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to customers
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{customer.name}</h1>
            <StatusBadge status={customer.status} />
            <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${typeTone[customer.type]}`}>
              {customer.type}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 tabular-nums">
            Customer ID: <span className="font-mono font-medium text-ink">{customer.id}</span>
            {customer.companyName ? ` · ${customer.companyName}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
            onClick={() => setEditOpen(true)}
          >
            Edit customer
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
        <Card title="Business & GST details">
          <dl>
            <DetailRow label="Customer ID" value={<span className="tabular-nums font-medium">{customer.id}</span>} />
            <DetailRow label="Customer name" value={customer.name} />
            <DetailRow label="Customer type" value={customer.type} />
            <DetailRow
              label="Company name"
              value={customer.companyName || <span className="text-slate-400">Not applicable</span>}
            />
            <DetailRow
              label="GST number"
              value={
                customer.gstNumber ? (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <span className="font-mono">{customer.gstNumber}</span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                      Registered
                    </span>
                  </span>
                ) : (
                  <span className="text-slate-400">Unregistered / not provided</span>
                )
              }
            />
          </dl>
        </Card>

        <Card title="Contact information">
          <dl>
            <DetailRow label="Contact person" value={customer.contactPerson} />
            <DetailRow
              label="Phone"
              value={
                <a href={`tel:${customer.phone.replace(/\s+/g, "")}`} className="tabular-nums text-brand hover:underline">
                  {customer.phone}
                </a>
              }
            />
            <DetailRow
              label="Email"
              value={
                <a href={`mailto:${customer.email}`} className="text-brand hover:underline">
                  {customer.email}
                </a>
              }
            />
            <DetailRow label="Address" value={<span className="whitespace-pre-line">{customer.address}</span>} />
          </dl>
        </Card>
      </div>

      <Card title="Record metadata">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Status</dt>
            <dd className="mt-1"><StatusBadge status={customer.status} /></dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Created on</dt>
            <dd className="mt-1 text-sm tabular-nums text-ink">{customer.createdAt}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Last updated</dt>
            <dd className="mt-1 text-sm tabular-nums text-ink">{customer.updatedAt}</dd>
          </div>
        </dl>
      </Card>

      <Card title="Service requests">
        {requestsError ? (
          <p role="alert" className="text-sm text-red-700">{requestsError}</p>
        ) : requestsLoading ? (
          <p className="text-sm text-slate-500">Loading service requests…</p>
        ) : (
          <DataTable
            columns={requestColumns}
            rows={requests}
            onSelect={setSelectedRequest}
            emptyMessage="No service requests linked to this customer."
          />
        )}
      </Card>

      <Card title="AMC contracts">
        {contractsError ? (
          <p role="alert" className="text-sm text-red-700">{contractsError}</p>
        ) : contractsLoading ? (
          <p className="text-sm text-slate-500">Loading AMC contracts…</p>
        ) : (
          <DataTable
            columns={amcColumns}
            rows={contracts}
            emptyMessage="No AMC contracts linked to this customer."
            renderActions={(c) => (
              <Link to={`/amc/${encodeURIComponent(c.id)}`} className="font-medium text-brand hover:underline">
                View
              </Link>
            )}
          />
        )}
      </Card>

      <Card title="Warranties">
        {warrantiesError ? (
          <p role="alert" className="text-sm text-red-700">{warrantiesError}</p>
        ) : warrantiesLoading ? (
          <p className="text-sm text-slate-500">Loading warranties…</p>
        ) : (
          <DataTable
            columns={warrantyColumns}
            rows={warranties}
            emptyMessage="No warranties linked to this customer."
            renderActions={(w) => (
              <Link to={`/warranty/${encodeURIComponent(w.id)}`} className="font-medium text-brand hover:underline">
                View
              </Link>
            )}
          />
        )}
      </Card>

      {selectedRequest && (
        <Modal title={selectedRequest.id} onClose={() => setSelectedRequest(undefined)}>
          <p className="font-medium">{customer.name}</p>
          <p className="font-mono text-xs text-slate-500">{selectedRequest.customerId}</p>
          <p className="my-2 text-sm text-slate-500">{selectedRequest.category}, {selectedRequest.date}</p>
          <StatusBadge status={selectedRequest.status} />
        </Modal>
      )}

      {editOpen && (
        <CustomerFormModal
          customer={customer}
          onSave={handleSave}
          onClose={() => setEditOpen(false)}
        />
      )}

      {deleteOpen && (
        <ConfirmDialog
          title="Delete customer"
          message={`Delete "${customer.name}" (${customer.id})? You will be redirected back to the customer directory.`}
          confirmLabel="Delete customer"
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
