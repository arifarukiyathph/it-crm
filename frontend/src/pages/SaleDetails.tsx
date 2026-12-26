import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import SaleFormModal from "../components/sales/SaleFormModal";
import { SaleStatusBadge } from "../components/sales/SaleStatusBadge";
import { Card, ConfirmDialog } from "../components/ui";
import { customerService, inventoryService, productService, saleService } from "../services";
import type { Customer, Product, Sale, SaleInput } from "../types";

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

export default function SaleDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [sale, setSale] = useState<Sale>();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [stockByProductId, setStockByProductId] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const loadData = useCallback(async () => {
    if (!id) {
      setError("Invalid sale ID.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [record, customerRows, productRows, inventoryRows] = await Promise.all([
        saleService.getById(id),
        customerService.list(),
        productService.list(),
        inventoryService.list(),
      ]);
      setSale(record);
      setCustomers(customerRows);
      setProducts(productRows);
      setStockByProductId(new Map(inventoryRows.map((i) => [i.productId, i.currentStock])));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load sale.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSave = async (input: SaleInput) => {
    if (!sale) return;
    const updated = await saleService.update(sale.id, input);
    setSale(updated);
    setEditOpen(false);
    setNotice(
      updated.status === "Completed"
        ? "Sale completed. Quantities were deducted from Inventory and this sale is now locked."
        : "Sale updated successfully.",
    );
    await loadData();
  };

  const handleComplete = async () => {
    if (!sale) return;
    setCompleting(true);
    setCompleteError("");
    try {
      const updated = await saleService.markCompleted(sale.id);
      setSale(updated);
      setCompleteOpen(false);
      const totalUnits = updated.items.reduce((sum, i) => sum + i.quantity, 0);
      setNotice(`Completed sale. Deducted ${totalUnits} unit(s) from Inventory and added stock history.`);
      await loadData();
    } catch (err) {
      setCompleteError(err instanceof Error ? err.message : "Could not complete sale.");
    } finally {
      setCompleting(false);
    }
  };

  const handleDelete = async () => {
    if (!sale) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await saleService.remove(sale.id);
      navigate("/sales", {
        replace: true,
        state: {
          notice: {
            tone: "success",
            text: `Deleted sale "${sale.id}".`,
          },
        },
      });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete sale.");
      setDeleting(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading sale…</p>;

  if (error || !sale) {
    return (
      <div className="space-y-4">
        <Link to="/sales" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to sales
        </Link>
        <Card>
          <p role="alert" className="text-sm text-red-700">{error || "Sale not found."}</p>
        </Card>
      </div>
    );
  }

  const isLocked = sale.status === "Completed" || sale.stockApplied;

  return (
    <div className="space-y-4">
      <div>
        <Link to="/sales" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to sales
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{sale.id}</h1>
            <SaleStatusBadge status={sale.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Customer:{" "}
            {sale.customerExists ? (
              <Link to={`/customers/${encodeURIComponent(sale.customerId)}`} className="font-medium text-brand hover:underline">
                {sale.customerName}
              </Link>
            ) : (
              sale.customerName
            )}{" "}
            (<span className="font-mono">{sale.customerId}</span>) · {sale.date}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sale.status === "Pending" && (
            <button
              type="button"
              className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              onClick={() => {
                setCompleteError("");
                setCompleteOpen(true);
              }}
            >
              Mark completed
            </button>
          )}
          {!isLocked ? (
            <>
              <button
                type="button"
                className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
                onClick={() => setEditOpen(true)}
              >
                Edit sale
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
              Completed · Locked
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
        <Card title="Sale details">
          <dl>
            <DetailRow label="Sale ID" value={<span className="font-mono font-medium">{sale.id}</span>} />
            <DetailRow label="Date" value={<span className="tabular-nums">{sale.date}</span>} />
            <DetailRow label="Status" value={<SaleStatusBadge status={sale.status} />} />
            <DetailRow
              label="Source quotation"
              value={
                sale.sourceQuotationId ? (
                  <Link
                    to={`/quotations/${encodeURIComponent(sale.sourceQuotationId)}`}
                    className="font-mono font-medium text-brand hover:underline"
                  >
                    {sale.sourceQuotationId}
                  </Link>
                ) : (
                  <span className="text-slate-400">Direct sale</span>
                )
              }
            />
            <DetailRow
              label="Inventory sync"
              value={
                sale.stockApplied
                  ? `Deducted from inventory${sale.stockAppliedAt ? ` (${sale.stockAppliedAt.slice(0, 10)})` : ""}`
                  : "Not deducted yet"
              }
            />
          </dl>
        </Card>

        <Card title="Customer">
          <dl>
            <DetailRow label="Customer ID" value={<span className="font-mono font-medium">{sale.customerId}</span>} />
            <DetailRow
              label="Customer name"
              value={
                sale.customerExists ? (
                  <Link to={`/customers/${encodeURIComponent(sale.customerId)}`} className="text-brand hover:underline">
                    {sale.customerName}
                  </Link>
                ) : (
                  <span className="text-slate-500">{sale.customerName}</span>
                )
              }
            />
            <DetailRow label="Company" value={sale.customerCompany || <span className="text-slate-400">—</span>} />
            <DetailRow label="Created on" value={<span className="tabular-nums">{sale.createdAt}</span>} />
            <DetailRow label="Last updated" value={<span className="tabular-nums">{sale.updatedAt}</span>} />
          </dl>
        </Card>
      </div>

      <Card title="Products sold">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-slate-500">
              <tr>
                <th className="px-2 py-2 font-medium">Product</th>
                <th className="px-2 py-2 text-right font-medium">Qty</th>
                <th className="px-2 py-2 text-right font-medium">Selling price</th>
                <th className="px-2 py-2 text-right font-medium">Amount</th>
                <th className="px-2 py-2 text-right font-medium">GST %</th>
                <th className="px-2 py-2 text-right font-medium">GST amount</th>
                <th className="px-2 py-2 text-right font-medium">Line total</th>
              </tr>
            </thead>
            <tbody>
              {sale.items.map((item) => (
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
                            Stock: {stockByProductId.get(item.productId) ?? 0}
                          </Link>
                        </>
                      )}
                    </p>
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{item.quantity}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{inr(item.sellingPrice)}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{inr(item.lineSubtotal)}</td>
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
            <dd className="tabular-nums text-ink">{inr(sale.subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">Discount</dt>
            <dd className="tabular-nums text-ink">− {inr(sale.discount)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">Taxable amount</dt>
            <dd className="tabular-nums text-ink">{inr(sale.taxableAmount)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">GST total</dt>
            <dd className="tabular-nums text-ink">{inr(sale.gstTotal)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-slate-200 pt-1.5 text-base font-semibold">
            <dt className="text-ink">Grand total</dt>
            <dd className="tabular-nums text-ink">{inr(sale.total)}</dd>
          </div>
        </dl>
      </Card>

      {editOpen && !isLocked && (
        <SaleFormModal
          sale={sale}
          customers={customers}
          products={products}
          stockByProductId={stockByProductId}
          onSave={handleSave}
          onClose={() => setEditOpen(false)}
        />
      )}

      {completeOpen && (
        <ConfirmDialog
          title="Complete sale"
          message={`Mark "${sale.id}" as Completed? Product quantities will be deducted from Inventory and stock history once (blocked if stock is insufficient), and this sale will be locked from edits or deletion.`}
          confirmLabel="Mark completed"
          busy={completing}
          error={completeError}
          onConfirm={() => void handleComplete()}
          onCancel={() => {
            if (!completing) {
              setCompleteError("");
              setCompleteOpen(false);
            }
          }}
        />
      )}

      {deleteOpen && !isLocked && (
        <ConfirmDialog
          title="Delete sale"
          message={`Delete "${sale.id}"? You will be redirected back to the sales list.`}
          confirmLabel="Delete sale"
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
