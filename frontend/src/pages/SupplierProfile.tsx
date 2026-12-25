import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import SupplierFormModal from "../components/suppliers/SupplierFormModal";
import { Card, ConfirmDialog, StatusBadge } from "../components/ui";
import { supplierService } from "../services";
import type { Supplier, SupplierInput } from "../types";

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-b border-slate-100 py-2.5 last:border-0 sm:grid sm:grid-cols-3 sm:gap-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink sm:col-span-2 sm:mt-0">{value}</dd>
    </div>
  );
}

export default function SupplierProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [supplier, setSupplier] = useState<Supplier>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const loadSupplier = useCallback(async () => {
    if (!id) {
      setError("Invalid supplier ID.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await supplierService.getById(id);
      setSupplier(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load supplier profile.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadSupplier();
  }, [loadSupplier]);

  const handleSave = async (input: SupplierInput) => {
    if (!supplier) return;
    const updated = await supplierService.update(supplier.id, input);
    setSupplier(updated);
    setEditOpen(false);
    setNotice("Supplier details updated successfully.");
  };

  const handleDelete = async () => {
    if (!supplier) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await supplierService.remove(supplier.id);
      navigate("/suppliers", {
        replace: true,
        state: {
          notice: {
            tone: "success",
            text: `Deleted supplier "${supplier.companyName}" (${supplier.id}).`,
          },
        },
      });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete supplier.");
      setDeleting(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading supplier profile…</p>;
  }

  if (error || !supplier) {
    return (
      <div className="space-y-4">
        <Link to="/suppliers" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to suppliers
        </Link>
        <Card>
          <p role="alert" className="text-sm text-red-700">{error || "Supplier not found."}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <Link to="/suppliers" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to suppliers
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{supplier.companyName}</h1>
            <StatusBadge status={supplier.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500 tabular-nums">
            Supplier ID: <span className="font-mono font-medium text-ink">{supplier.id}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
            onClick={() => setEditOpen(true)}
          >
            Edit supplier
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
            <DetailRow label="Supplier ID" value={<span className="font-mono font-medium">{supplier.id}</span>} />
            <DetailRow label="Company name" value={supplier.companyName} />
            <DetailRow
              label="GST number"
              value={
                supplier.gstNumber ? (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <span className="font-mono">{supplier.gstNumber}</span>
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
            <DetailRow label="Contact person" value={supplier.contactPerson} />
            <DetailRow
              label="Phone"
              value={
                <a href={`tel:${supplier.phone.replace(/\s+/g, "")}`} className="tabular-nums text-brand hover:underline">
                  {supplier.phone}
                </a>
              }
            />
            <DetailRow
              label="Email"
              value={
                <a href={`mailto:${supplier.email}`} className="text-brand hover:underline">
                  {supplier.email}
                </a>
              }
            />
            <DetailRow label="Address" value={<span className="whitespace-pre-line">{supplier.address}</span>} />
          </dl>
        </Card>
      </div>

      <Card title="Record metadata">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Status</dt>
            <dd className="mt-1"><StatusBadge status={supplier.status} /></dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Created on</dt>
            <dd className="mt-1 text-sm tabular-nums text-ink">{supplier.createdAt}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Last updated</dt>
            <dd className="mt-1 text-sm tabular-nums text-ink">{supplier.updatedAt}</dd>
          </div>
        </dl>
      </Card>

      {editOpen && (
        <SupplierFormModal
          supplier={supplier}
          onSave={handleSave}
          onClose={() => setEditOpen(false)}
        />
      )}

      {deleteOpen && (
        <ConfirmDialog
          title="Delete supplier"
          message={`Delete "${supplier.companyName}" (${supplier.id})? You will be redirected back to the supplier directory.`}
          confirmLabel="Delete supplier"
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
