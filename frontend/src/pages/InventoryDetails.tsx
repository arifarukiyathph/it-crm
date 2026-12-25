import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { MovementTypeBadge, StockStatusBadge } from "../components/inventory/StockBadges";
import StockMovementFormModal from "../components/inventory/StockMovementFormModal";
import { validateReorderLevel } from "../components/inventory/validation";
import { Card, StatusBadge, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { inventoryService } from "../services";
import type { InventoryItem, MovementType, StockMovement, StockMovementInput } from "../types";

const movementColumns: Column<StockMovement>[] = [
  {
    header: "Movement ID",
    cell: (m) => <span className="whitespace-nowrap font-mono text-xs font-medium text-slate-700">{m.id}</span>,
  },
  {
    header: "Date",
    cell: (m) => <span className="whitespace-nowrap tabular-nums text-slate-700">{m.date}</span>,
  },
  {
    header: "Type",
    cell: (m) => <MovementTypeBadge type={m.type} />,
  },
  {
    header: "Quantity",
    className: "text-right",
    cell: (m) => (
      <span
        className={`whitespace-nowrap font-medium tabular-nums ${
          m.type === "Stock in" ? "text-emerald-700" : "text-amber-700"
        }`}
      >
        {m.type === "Stock in" ? `+${m.quantity}` : `−${m.quantity}`}
      </span>
    ),
  },
  {
    header: "Balance after",
    className: "text-right",
    cell: (m) => <span className="whitespace-nowrap tabular-nums text-ink">{m.resultingStock}</span>,
  },
  {
    header: "Reason",
    cell: (m) => <span className="text-slate-700">{m.reason}</span>,
  },
];

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-b border-slate-100 py-2.5 last:border-0 sm:grid sm:grid-cols-3 sm:gap-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink sm:col-span-2 sm:mt-0">{value}</dd>
    </div>
  );
}

export default function InventoryDetails() {
  const { productId } = useParams<{ productId: string }>();

  const [item, setItem] = useState<InventoryItem>();
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [reorderInput, setReorderInput] = useState("");
  const [reorderError, setReorderError] = useState("");
  const [savingReorder, setSavingReorder] = useState(false);

  const [movementModal, setMovementModal] = useState<{ open: boolean; type: MovementType }>({
    open: false,
    type: "Stock in",
  });

  const loadData = useCallback(async () => {
    if (!productId) {
      setError("Invalid product ID.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [nextItem, nextMovements] = await Promise.all([
        inventoryService.getByProductId(productId),
        inventoryService.getMovements(productId),
      ]);
      setItem(nextItem);
      setReorderInput(String(nextItem.reorderLevel));
      setMovements(nextMovements);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load inventory details.");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRecordMovement = async (input: StockMovementInput) => {
    const { item: updatedItem, movement } = await inventoryService.recordMovement(input);
    const verb = movement.type === "Stock in" ? "Added" : "Removed";
    setNotice(`${verb} ${movement.quantity} unit(s). Current stock is now ${updatedItem.currentStock}.`);
    setMovementModal({ open: false, type: "Stock in" });
    await loadData();
  };

  const handleUpdateReorder = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!item) return;
    const validationMsg = validateReorderLevel(reorderInput);
    if (validationMsg) {
      setReorderError(validationMsg);
      return;
    }
    setReorderError("");
    setSavingReorder(true);
    try {
      const updated = await inventoryService.updateReorderLevel(item.productId, Number(reorderInput));
      setItem(updated);
      setReorderInput(String(updated.reorderLevel));
      setNotice(`Updated reorder level to ${updated.reorderLevel}. Status is now "${updated.stockStatus}".`);
    } catch (err) {
      setReorderError(err instanceof Error ? err.message : "Could not update reorder level.");
    } finally {
      setSavingReorder(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading inventory details…</p>;

  if (error || !item) {
    return (
      <div className="space-y-4">
        <Link to="/inventory" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to inventory
        </Link>
        <Card>
          <p role="alert" className="text-sm text-red-700">{error || "Inventory item not found."}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <Link to="/inventory" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to inventory
        </Link>
        <Link
          to={`/products/${encodeURIComponent(item.productId)}`}
          className="inline-block text-sm text-slate-600 hover:text-brand hover:underline"
        >
          View product record →
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{item.productName}</h1>
            <StockStatusBadge status={item.stockStatus} />
          </div>
          <p className="mt-1 text-sm text-slate-500 tabular-nums">
            Product ID: <span className="font-mono font-medium text-ink">{item.productId}</span>
            {" · "}
            Code: <span className="font-mono">{item.productCode}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
            onClick={() => setMovementModal({ open: true, type: "Stock in" })}
          >
            + Stock in
          </button>
          <button
            type="button"
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={item.currentStock <= 0}
            title={item.currentStock <= 0 ? "No stock available to remove" : undefined}
            onClick={() => setMovementModal({ open: true, type: "Stock out" })}
          >
            − Stock out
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
        <Card title="Stock summary">
          <dl>
            <DetailRow
              label="Current stock"
              value={<span className="text-lg font-semibold tabular-nums">{item.currentStock}</span>}
            />
            <DetailRow label="Stock status" value={<StockStatusBadge status={item.stockStatus} />} />
            <DetailRow label="Last updated" value={<span className="tabular-nums">{item.updatedAt}</span>} />
          </dl>

          <form noValidate onSubmit={handleUpdateReorder} className="mt-4 border-t border-slate-100 pt-4">
            <label htmlFor="reorder-level" className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">
              Reorder level
            </label>
            <div className="flex flex-wrap items-start gap-2">
              <div className="flex-1 sm:max-w-[160px]">
                <input
                  id="reorder-level"
                  type="number"
                  min="0"
                  step="1"
                  className={`${fieldClass} w-full tabular-nums ${reorderError ? "border-red-500" : ""}`}
                  value={reorderInput}
                  onChange={(e) => {
                    setReorderInput(e.target.value);
                    setReorderError("");
                  }}
                  aria-invalid={Boolean(reorderError)}
                  aria-describedby={reorderError ? "err-reorder" : undefined}
                />
                {reorderError && <p id="err-reorder" className="mt-1 text-xs text-red-600">{reorderError}</p>}
              </div>
              <button
                type="submit"
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-slate-50 disabled:opacity-60"
                disabled={savingReorder}
              >
                {savingReorder ? "Saving…" : "Update level"}
              </button>
            </div>
          </form>
        </Card>

        <Card title="Linked product">
          <dl>
            <DetailRow label="Product ID" value={<span className="font-mono font-medium">{item.productId}</span>} />
            <DetailRow label="Product name" value={item.productName} />
            <DetailRow label="Code (SKU)" value={<span className="font-mono">{item.productCode}</span>} />
            <DetailRow label="Category" value={item.category} />
            <DetailRow label="Brand" value={item.brand} />
            <DetailRow label="Product status" value={<StatusBadge status={item.productStatus} />} />
          </dl>
        </Card>
      </div>

      <Card title="Stock movement history">
        <DataTable
          columns={movementColumns}
          rows={movements}
          emptyMessage="No stock movements recorded for this product yet."
        />
      </Card>

      {movementModal.open && (
        <StockMovementFormModal
          items={[item]}
          defaultProductId={item.productId}
          defaultType={movementModal.type}
          lockProduct
          onSave={handleRecordMovement}
          onClose={() => setMovementModal({ open: false, type: "Stock in" })}
        />
      )}
    </div>
  );
}
