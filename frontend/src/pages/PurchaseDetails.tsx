import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import PurchaseFormModal from "../components/purchases/PurchaseFormModal";
import { PurchaseStatusBadge } from "../components/purchases/PurchaseStatusBadge";
import { Card, ConfirmDialog } from "../components/ui";
import { productService, purchaseService, supplierService } from "../services";
import type { Product, Purchase, PurchaseInput, Supplier } from "../types";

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

export default function PurchaseDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [purchase, setPurchase] = useState<Purchase>();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [receiveError, setReceiveError] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const loadData = useCallback(async () => {
    if (!id) {
      setError("Invalid purchase ID.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [po, supplierRows, productRows] = await Promise.all([
        purchaseService.getById(id),
        supplierService.list(),
        productService.list(),
      ]);
      setPurchase(po);
      setSuppliers(supplierRows);
      setProducts(productRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load purchase order.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSave = async (input: PurchaseInput) => {
    if (!purchase) return;
    const updated = await purchaseService.update(purchase.id, input);
    setPurchase(updated);
    setEditOpen(false);
    setNotice(
      updated.status === "Received"
        ? "Purchase marked as Received. Quantities were added to Inventory and this record is now locked."
        : "Purchase order updated successfully.",
    );
  };

  const handleReceive = async () => {
    if (!purchase) return;
    setReceiving(true);
    setReceiveError("");
    try {
      const updated = await purchaseService.markReceived(purchase.id);
      setPurchase(updated);
      setReceiveOpen(false);
      const totalUnits = updated.items.reduce((sum, i) => sum + i.quantity, 0);
      setNotice(`Marked as Received. Added ${totalUnits} unit(s) to Inventory and stock history.`);
    } catch (err) {
      setReceiveError(err instanceof Error ? err.message : "Could not mark purchase as received.");
    } finally {
      setReceiving(false);
    }
  };

  const handleDelete = async () => {
    if (!purchase) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await purchaseService.remove(purchase.id);
      navigate("/purchases", {
        replace: true,
        state: {
          notice: {
            tone: "success",
            text: `Deleted purchase "${purchase.id}".`,
          },
        },
      });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete purchase.");
      setDeleting(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading purchase order…</p>;

  if (error || !purchase) {
    return (
      <div className="space-y-4">
        <Link to="/purchases" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to purchases
        </Link>
        <Card>
          <p role="alert" className="text-sm text-red-700">{error || "Purchase order not found."}</p>
        </Card>
      </div>
    );
  }

  const isLocked = purchase.status === "Received" || purchase.stockApplied;

  return (
    <div className="space-y-4">
      <div>
        <Link to="/purchases" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to purchases
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{purchase.id}</h1>
            <PurchaseStatusBadge status={purchase.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Supplier:{" "}
            {purchase.supplierExists ? (
              <Link to={`/suppliers/${encodeURIComponent(purchase.supplierId)}`} className="font-medium text-brand hover:underline">
                {purchase.supplierName}
              </Link>
            ) : (
              purchase.supplierName
            )}{" "}
            (<span className="font-mono">{purchase.supplierId}</span>) · {purchase.date}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {purchase.status === "Ordered" && (
            <button
              type="button"
              className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              onClick={() => {
                setReceiveError("");
                setReceiveOpen(true);
              }}
            >
              Mark as received
            </button>
          )}
          {!isLocked ? (
            <>
              <button
                type="button"
                className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
                onClick={() => setEditOpen(true)}
              >
                Edit purchase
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
            </>
          ) : (
            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
              Received · Locked
            </span>
          )}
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
        <Card title="Order details">
          <dl>
            <DetailRow label="Purchase ID" value={<span className="font-mono font-medium">{purchase.id}</span>} />
            <DetailRow label="Date" value={<span className="tabular-nums">{purchase.date}</span>} />
            <DetailRow label="Status" value={<PurchaseStatusBadge status={purchase.status} />} />
            <DetailRow
              label="Inventory sync"
              value={
                purchase.stockApplied
                  ? `Added to inventory${purchase.stockAppliedAt ? ` (${purchase.stockAppliedAt.slice(0, 10)})` : ""}`
                  : "Not applied yet"
              }
            />
          </dl>
        </Card>

        <Card title="Supplier">
          <dl>
            <DetailRow label="Supplier ID" value={<span className="font-mono font-medium">{purchase.supplierId}</span>} />
            <DetailRow
              label="Company name"
              value={
                purchase.supplierExists ? (
                  <Link to={`/suppliers/${encodeURIComponent(purchase.supplierId)}`} className="text-brand hover:underline">
                    {purchase.supplierName}
                  </Link>
                ) : (
                  <span className="text-slate-500">{purchase.supplierName}</span>
                )
              }
            />
            <DetailRow label="Created on" value={<span className="tabular-nums">{purchase.createdAt}</span>} />
            <DetailRow label="Last updated" value={<span className="tabular-nums">{purchase.updatedAt}</span>} />
          </dl>
        </Card>
      </div>

      <Card title="Purchased products">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-slate-500">
              <tr>
                <th className="px-2 py-2 font-medium">Product</th>
                <th className="px-2 py-2 text-right font-medium">Qty</th>
                <th className="px-2 py-2 text-right font-medium">Purchase price</th>
                <th className="px-2 py-2 text-right font-medium">GST %</th>
                <th className="px-2 py-2 text-right font-medium">GST amount</th>
                <th className="px-2 py-2 text-right font-medium">Line total</th>
              </tr>
            </thead>
            <tbody>
              {purchase.items.map((item) => (
                <tr key={item.productId} className="border-b last:border-0">
                  <td className="px-2 py-2.5">
                    {item.productExists ? (
                      <Link to={`/products/${encodeURIComponent(item.productId)}`} className="font-medium text-ink hover:text-brand hover:underline">
                        {item.productName}
                      </Link>
                    ) : (
                      <span className="text-slate-500">{item.productName}</span>
                    )}
                    <p className="font-mono text-xs text-slate-500">
                      {item.productId}
                      {item.productCode ? ` · ${item.productCode}` : ""}
                      {item.productExists && (
                        <>
                          {" · "}
                          <Link to={`/inventory/${encodeURIComponent(item.productId)}`} className="font-sans text-brand hover:underline">
                            Inventory
                          </Link>
                        </>
                      )}
                    </p>
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{item.quantity}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{inr(item.purchasePrice)}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{item.gstPercent}%</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{inr(item.lineGst)}</td>
                  <td className="px-2 py-2.5 text-right font-medium tabular-nums">{inr(item.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <dl className="ml-auto mt-4 max-w-xs space-y-1 border-t border-slate-200 pt-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">Subtotal</dt>
            <dd className="tabular-nums text-ink">{inr(purchase.subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">GST total</dt>
            <dd className="tabular-nums text-ink">{inr(purchase.gstTotal)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-slate-200 pt-1.5 text-base font-semibold">
            <dt className="text-ink">Grand total</dt>
            <dd className="tabular-nums text-ink">{inr(purchase.total)}</dd>
          </div>
        </dl>
      </Card>

      {editOpen && !isLocked && (
        <PurchaseFormModal
          purchase={purchase}
          suppliers={suppliers}
          products={products}
          onSave={handleSave}
          onClose={() => setEditOpen(false)}
        />
      )}

      {receiveOpen && (
        <ConfirmDialog
          title="Mark purchase as received"
          message={`Mark "${purchase.id}" as Received? All product quantities will be added to Inventory and stock history once, and this purchase will be locked from edits or deletion.`}
          confirmLabel="Mark received"
          busy={receiving}
          error={receiveError}
          onConfirm={() => void handleReceive()}
          onCancel={() => {
            if (!receiving) {
              setReceiveError("");
              setReceiveOpen(false);
            }
          }}
        />
      )}

      {deleteOpen && !isLocked && (
        <ConfirmDialog
          title="Delete purchase"
          message={`Delete "${purchase.id}"? You will be redirected back to the purchases list.`}
          confirmLabel="Delete purchase"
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
