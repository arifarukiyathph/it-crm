import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ClaimFormModal from "../components/warranty/ClaimFormModal";
import { ClaimStatusBadge, WarrantyStatusBadge } from "../components/warranty/WarrantyBadges";
import { Card } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { warrantyService } from "../services";
import type { Warranty, WarrantyClaim, WarrantyClaimInput } from "../types";

const claimColumns: Column<WarrantyClaim>[] = [
  { header: "Claim ID", cell: (c) => <span className="font-mono text-xs font-semibold text-slate-700">{c.id}</span> },
  { header: "Date", cell: (c) => <span className="whitespace-nowrap tabular-nums text-slate-700">{c.date}</span> },
  { header: "Issue", cell: (c) => <span className="text-ink">{c.issue}</span> },
  { header: "Status", cell: (c) => <ClaimStatusBadge status={c.status} /> },
];

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-b border-slate-100 py-2.5 last:border-0 sm:grid sm:grid-cols-3 sm:gap-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink sm:col-span-2 sm:mt-0">{value}</dd>
    </div>
  );
}

export default function WarrantyDetails() {
  const { id } = useParams<{ id: string }>();

  const [warranty, setWarranty] = useState<Warranty>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [claimOpen, setClaimOpen] = useState(false);

  const loadWarranty = useCallback(async () => {
    if (!id) {
      setError("Invalid warranty ID.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await warrantyService.getById(id);
      setWarranty(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load warranty.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadWarranty();
  }, [loadWarranty]);

  const handleRecordClaim = async (input: WarrantyClaimInput) => {
    if (!warranty) return;
    const updated = await warrantyService.recordClaim(warranty.id, input);
    setWarranty(updated);
    setClaimOpen(false);
    setNotice("Warranty claim recorded successfully.");
  };

  if (loading) return <p className="text-sm text-slate-500">Loading warranty…</p>;

  if (error || !warranty) {
    return (
      <div className="space-y-4">
        <Link to="/warranty" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to warranty
        </Link>
        <Card>
          <p role="alert" className="text-sm text-red-700">{error || "Warranty not found."}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <Link to="/warranty" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to warranty
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{warranty.id}</h1>
            <WarrantyStatusBadge status={warranty.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {warranty.productName} · {warranty.customerName} · Sale{" "}
            <Link to={`/sales/${encodeURIComponent(warranty.saleId)}`} className="font-mono font-medium text-brand hover:underline">
              {warranty.saleId}
            </Link>
          </p>
        </div>

        <button
          type="button"
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
          onClick={() => setClaimOpen(true)}
        >
          + Record claim
        </button>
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
        <Card title="Warranty coverage">
          <dl>
            <DetailRow label="Warranty ID" value={<span className="font-mono font-medium">{warranty.id}</span>} />
            <DetailRow label="Status" value={<WarrantyStatusBadge status={warranty.status} />} />
            <DetailRow label="Duration" value={<span className="tabular-nums">{warranty.warrantyMonths} months</span>} />
            <DetailRow label="Start date (sale)" value={<span className="tabular-nums">{warranty.startDate}</span>} />
            <DetailRow label="End date" value={<span className="tabular-nums">{warranty.endDate}</span>} />
            <DetailRow
              label="Days remaining"
              value={
                warranty.daysRemaining < 0 ? (
                  <span className="text-red-700 tabular-nums">Expired {Math.abs(warranty.daysRemaining)} day(s) ago</span>
                ) : (
                  <span className="tabular-nums">{warranty.daysRemaining} day(s)</span>
                )
              }
            />
          </dl>
        </Card>

        <Card title="Linked sale, customer & product">
          <dl>
            <DetailRow
              label="Sale ID"
              value={
                <Link to={`/sales/${encodeURIComponent(warranty.saleId)}`} className="font-mono font-medium text-brand hover:underline">
                  {warranty.saleId}
                </Link>
              }
            />
            <DetailRow
              label="Customer"
              value={
                warranty.customerExists ? (
                  <Link to={`/customers/${encodeURIComponent(warranty.customerId)}`} className="text-brand hover:underline">
                    {warranty.customerName}
                  </Link>
                ) : (
                  warranty.customerName
                )
              }
            />
            <DetailRow
              label="Product"
              value={
                warranty.productExists ? (
                  <Link to={`/products/${encodeURIComponent(warranty.productId)}`} className="text-brand hover:underline">
                    {warranty.productName}
                  </Link>
                ) : (
                  warranty.productName
                )
              }
            />
            <DetailRow label="Product ID" value={<span className="font-mono">{warranty.productId}</span>} />
            <DetailRow label="Quantity" value={<span className="tabular-nums font-medium">{warranty.quantity}</span>} />
          </dl>
        </Card>
      </div>

      <Card title={`Warranty claims (${warranty.claims.length})`}>
        <DataTable
          columns={claimColumns}
          rows={warranty.claims}
          emptyMessage="No warranty claims recorded yet."
        />
      </Card>

      {claimOpen && (
        <ClaimFormModal
          warranty={warranty}
          onSave={handleRecordClaim}
          onClose={() => setClaimOpen(false)}
        />
      )}
    </div>
  );
}
