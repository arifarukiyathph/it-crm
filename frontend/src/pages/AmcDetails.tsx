import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AmcFormModal from "../components/amc/AmcFormModal";
import { AmcStatusBadge } from "../components/amc/AmcStatusBadge";
import { Card, ConfirmDialog } from "../components/ui";
import { amcService, customerService, productService } from "../services";
import type { AmcContract, AmcInput, AmcRenewInput, Customer, Product } from "../types";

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

export default function AmcDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [contract, setContract] = useState<AmcContract>();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [modalMode, setModalMode] = useState<"edit" | "renew" | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const loadData = useCallback(async () => {
    if (!id) {
      setError("Invalid AMC ID.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [record, customerRows, productRows] = await Promise.all([
        amcService.getById(id),
        customerService.list(),
        productService.list(),
      ]);
      setContract(record);
      setCustomers(customerRows);
      setProducts(productRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load AMC contract.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSave = async (input: AmcInput) => {
    if (!contract) return;
    const updated = await amcService.update(contract.id, input);
    setContract(updated);
    setModalMode(null);
    setNotice("AMC contract updated successfully.");
  };

  const handleRenew = async (input: AmcRenewInput) => {
    if (!contract) return;
    const renewed = await amcService.renew(contract.id, input);
    setModalMode(null);
    navigate(`/amc/${encodeURIComponent(renewed.id)}`, {
      state: { notice: `Renewed from ${contract.id} as new contract "${renewed.id}".` },
    });
  };

  const handleDelete = async () => {
    if (!contract) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await amcService.remove(contract.id);
      navigate("/amc", {
        replace: true,
        state: {
          notice: {
            tone: "success",
            text: `Deleted AMC contract "${contract.id}".`,
          },
        },
      });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete AMC contract.");
      setDeleting(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading AMC contract…</p>;

  if (error || !contract) {
    return (
      <div className="space-y-4">
        <Link to="/amc" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to AMC
        </Link>
        <Card>
          <p role="alert" className="text-sm text-red-700">{error || "AMC contract not found."}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <Link to="/amc" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to AMC
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{contract.id}</h1>
            <AmcStatusBadge status={contract.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Customer:{" "}
            {contract.customerExists ? (
              <Link to={`/customers/${encodeURIComponent(contract.customerId)}`} className="font-medium text-brand hover:underline">
                {contract.customerName}
              </Link>
            ) : (
              contract.customerName
            )}{" "}
            (<span className="font-mono">{contract.customerId}</span>) ·{" "}
            <span className="tabular-nums">{contract.startDate} to {contract.endDate}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            onClick={() => setModalMode("renew")}
          >
            Renew contract
          </button>
          <button
            type="button"
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
            onClick={() => setModalMode("edit")}
          >
            Edit contract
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
        <Card title="Contract details">
          <dl>
            <DetailRow label="AMC ID" value={<span className="font-mono font-medium">{contract.id}</span>} />
            <DetailRow label="Status" value={<AmcStatusBadge status={contract.status} />} />
            <DetailRow label="Start date" value={<span className="tabular-nums">{contract.startDate}</span>} />
            <DetailRow label="End date" value={<span className="tabular-nums">{contract.endDate}</span>} />
            <DetailRow
              label="Days remaining"
              value={
                contract.daysRemaining === null ? (
                  <span className="text-slate-400">Cancelled</span>
                ) : contract.daysRemaining < 0 ? (
                  <span className="text-red-700 tabular-nums">Expired {Math.abs(contract.daysRemaining)} day(s) ago</span>
                ) : (
                  <span className="tabular-nums">{contract.daysRemaining} day(s)</span>
                )
              }
            />
            <DetailRow label="Amount" value={<span className="font-semibold tabular-nums">{inr(contract.amount)}</span>} />
            <DetailRow label="Visits included" value={<span className="tabular-nums">{contract.visitsIncluded}</span>} />
            {contract.renewedFromId && (
              <DetailRow
                label="Renewed from"
                value={
                  <Link to={`/amc/${encodeURIComponent(contract.renewedFromId)}`} className="font-mono text-brand hover:underline">
                    {contract.renewedFromId}
                  </Link>
                }
              />
            )}
          </dl>
        </Card>

        <Card title="Customer & metadata">
          <dl>
            <DetailRow label="Customer ID" value={<span className="font-mono font-medium">{contract.customerId}</span>} />
            <DetailRow
              label="Customer name"
              value={
                contract.customerExists ? (
                  <Link to={`/customers/${encodeURIComponent(contract.customerId)}`} className="text-brand hover:underline">
                    {contract.customerName}
                  </Link>
                ) : (
                  <span className="text-slate-500">{contract.customerName}</span>
                )
              }
            />
            <DetailRow label="Created on" value={<span className="tabular-nums">{contract.createdAt}</span>} />
            <DetailRow label="Last updated" value={<span className="tabular-nums">{contract.updatedAt}</span>} />
          </dl>
        </Card>
      </div>

      <Card title="Covered products">
        <ul className="divide-y divide-slate-100">
          {contract.coveredProducts.map((p) => (
            <li key={p.productId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm first:pt-0 last:pb-0">
              <div>
                {p.productExists ? (
                  <Link to={`/products/${encodeURIComponent(p.productId)}`} className="font-medium text-ink hover:text-brand hover:underline">
                    {p.productName}
                  </Link>
                ) : (
                  <span className="text-slate-500">{p.productName}</span>
                )}
                {p.productCode && <span className="ml-2 font-mono text-xs text-slate-500">{p.productCode}</span>}
              </div>
              <span className="font-mono text-xs text-slate-500">{p.productId}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Notes">
        <p className="whitespace-pre-line text-sm text-ink">
          {contract.notes || <span className="text-slate-400">No notes recorded.</span>}
        </p>
      </Card>

      {modalMode && (
        <AmcFormModal
          mode={modalMode}
          contract={contract}
          customers={customers}
          products={products}
          onSave={handleSave}
          onRenew={handleRenew}
          onClose={() => setModalMode(null)}
        />
      )}

      {deleteOpen && (
        <ConfirmDialog
          title="Delete AMC contract"
          message={`Delete "${contract.id}"? You will be redirected back to the AMC list.`}
          confirmLabel="Delete contract"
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
