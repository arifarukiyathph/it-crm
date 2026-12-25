import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MovementTypeBadge, StockStatusBadge } from "../components/inventory/StockBadges";
import StockMovementFormModal from "../components/inventory/StockMovementFormModal";
import { Card, StatCard, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { inventoryService } from "../services";
import {
  movementTypes,
  productCategories,
  stockStatuses,
  type InventoryFilters,
  type InventoryItem,
  type InventorySummary,
  type MovementType,
  type ProductCategory,
  type StockMovement,
  type StockMovementInput,
  type StockStatus,
} from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";

type Notice = { tone: "success" | "error"; text: string };

const stockColumns: Column<InventoryItem>[] = [
  {
    header: "Product ID",
    cell: (item) => (
      <Link
        to={`/inventory/${encodeURIComponent(item.productId)}`}
        className="whitespace-nowrap font-mono text-xs font-medium text-brand hover:underline"
      >
        {item.productId}
      </Link>
    ),
  },
  {
    header: "Product",
    cell: (item) => (
      <div className="min-w-[180px]">
        <Link
          to={`/inventory/${encodeURIComponent(item.productId)}`}
          className="font-medium text-ink hover:text-brand hover:underline"
        >
          {item.productName}
        </Link>
        <p className="font-mono text-xs text-slate-500">{item.productCode}</p>
      </div>
    ),
  },
  {
    header: "Category",
    cell: (item) => <span className="whitespace-nowrap text-slate-700">{item.category}</span>,
  },
  {
    header: "Brand",
    cell: (item) => <span className="whitespace-nowrap text-slate-700">{item.brand}</span>,
  },
  {
    header: "Current stock",
    className: "text-right",
    cell: (item) => <span className="whitespace-nowrap font-semibold tabular-nums text-ink">{item.currentStock}</span>,
  },
  {
    header: "Reorder level",
    className: "text-right",
    cell: (item) => <span className="whitespace-nowrap tabular-nums text-slate-700">{item.reorderLevel}</span>,
  },
  {
    header: "Status",
    cell: (item) => <StockStatusBadge status={item.stockStatus} />,
  },
];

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
    header: "Product",
    cell: (m) => (
      <div className="min-w-[160px]">
        {m.productExists ? (
          <Link
            to={`/inventory/${encodeURIComponent(m.productId)}`}
            className="font-medium text-ink hover:text-brand hover:underline"
          >
            {m.productName}
          </Link>
        ) : (
          <span className="text-slate-500">{m.productName}</span>
        )}
        <p className="font-mono text-xs text-slate-500">{m.productId}</p>
      </div>
    ),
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

export default function Inventory() {
  const [allItems, setAllItems] = useState<InventoryItem[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [summary, setSummary] = useState<InventorySummary>({
    totalProducts: 0,
    inStock: 0,
    lowStock: 0,
    outOfStock: 0,
    totalUnits: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | "">("");
  const [brandFilter, setBrandFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<StockStatus | "">("");

  const [movementQuery, setMovementQuery] = useState("");
  const [movementTypeFilter, setMovementTypeFilter] = useState<MovementType | "">("");

  const [modalState, setModalState] = useState<{
    open: boolean;
    productId?: string;
    type: MovementType;
    lockProduct?: boolean;
  }>({ open: false, type: "Stock in" });
  const [notice, setNotice] = useState<Notice | null>(null);

  const loadData = useCallback(async (filters: InventoryFilters) => {
    try {
      setLoadError("");
      const [allRows, filteredRows, nextSummary, nextMovements] = await Promise.all([
        inventoryService.list(),
        inventoryService.list(filters),
        inventoryService.getSummary(),
        inventoryService.getMovements(),
      ]);
      setAllItems(allRows);
      setItems(filteredRows);
      setSummary(nextSummary);
      setMovements(nextMovements);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load inventory.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData({
      query,
      category: categoryFilter,
      brand: brandFilter,
      stockStatus: statusFilter,
    });
  }, [loadData, query, categoryFilter, brandFilter, statusFilter]);

  const refresh = () =>
    loadData({
      query,
      category: categoryFilter,
      brand: brandFilter,
      stockStatus: statusFilter,
    });

  const handleRecordMovement = async (input: StockMovementInput) => {
    const { item, movement } = await inventoryService.recordMovement(input);
    const verb = movement.type === "Stock in" ? "Added" : "Removed";
    setNotice({
      tone: "success",
      text: `${verb} ${movement.quantity} unit(s) for "${item.productName}" (${item.productId}). Current stock: ${item.currentStock}.`,
    });
    setModalState({ open: false, type: "Stock in" });
    await refresh();
  };

  const hasActiveFilters = Boolean(query.trim() || categoryFilter || brandFilter || statusFilter);
  const clearFilters = () => {
    setQuery("");
    setCategoryFilter("");
    setBrandFilter("");
    setStatusFilter("");
  };

  const brands = Array.from(new Set(allItems.map((i) => i.brand))).sort((a, b) => a.localeCompare(b));

  const mq = movementQuery.trim().toLowerCase();
  const filteredMovements = movements.filter((m) => {
    if (movementTypeFilter && m.type !== movementTypeFilter) return false;
    if (!mq) return true;
    return `${m.id} ${m.productId} ${m.productName} ${m.reason} ${m.date}`.toLowerCase().includes(mq);
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Inventory</h1>
          <p className="text-sm text-slate-500">
            {useMock
              ? "Showing sample data · Track product stock levels, reorder alerts, and movement history"
              : "Track product stock levels, reorder alerts, and movement history"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90 disabled:opacity-60"
            disabled={!allItems.length}
            onClick={() => setModalState({ open: true, type: "Stock in" })}
          >
            + Stock in
          </button>
          <button
            type="button"
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-slate-50 disabled:opacity-60"
            disabled={!allItems.length}
            onClick={() => setModalState({ open: true, type: "Stock out" })}
          >
            − Stock out
          </button>
        </div>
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
        <StatCard label="Total products" value={String(summary.totalProducts)} note={`${summary.totalUnits} total units`} />
        <StatCard label="In stock" value={String(summary.inStock)} note="Above reorder level" />
        <StatCard label="Low stock" value={String(summary.lowStock)} note="At or below reorder level" />
        <StatCard label="Out of stock" value={String(summary.outOfStock)} note="Zero units available" />
      </div>

      <Card title="Current stock">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search product ID, name, code, brand…"
            aria-label="Search inventory"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className={fieldClass}
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ProductCategory | "")}
          >
            <option value="">All categories</option>
            {productCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            className={fieldClass}
            aria-label="Filter by brand"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
          >
            <option value="">All brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
          <select
            className={fieldClass}
            aria-label="Filter by stock status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StockStatus | "")}
          >
            <option value="">All stock statuses</option>
            {stockStatuses.map((s) => (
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
            ? "Loading inventory…"
            : hasActiveFilters
              ? `Showing ${items.length} of ${summary.totalProducts} products`
              : `${summary.totalProducts} ${summary.totalProducts === 1 ? "product" : "products"}`}
        </p>

        {loadError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load inventory: {loadError}{" "}
            <button type="button" className="font-medium underline" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading inventory…</p>
        ) : (
          <DataTable
            columns={stockColumns}
            rows={items}
            emptyMessage={
              summary.totalProducts === 0
                ? "No products found. Add products in the Products module first."
                : "No matching inventory records. Change the search or filters."
            }
            renderActions={(item) => (
              <div className="inline-flex items-center justify-end gap-3">
                <Link
                  to={`/inventory/${encodeURIComponent(item.productId)}`}
                  className="font-medium text-brand hover:underline"
                >
                  History
                </Link>
                <button
                  type="button"
                  className="text-emerald-700 hover:text-emerald-900 hover:underline"
                  onClick={() =>
                    setModalState({ open: true, productId: item.productId, type: "Stock in", lockProduct: true })
                  }
                >
                  Stock in
                </button>
                <button
                  type="button"
                  className="text-amber-700 hover:text-amber-900 hover:underline disabled:cursor-not-allowed disabled:opacity-40"
                  disabled={item.currentStock <= 0}
                  title={item.currentStock <= 0 ? "No stock available to remove" : undefined}
                  onClick={() =>
                    setModalState({ open: true, productId: item.productId, type: "Stock out", lockProduct: true })
                  }
                >
                  Stock out
                </button>
              </div>
            )}
          />
        )}
      </Card>

      <Card title="Stock movement history">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search movement ID, product, reason…"
            aria-label="Search stock movements"
            value={movementQuery}
            onChange={(e) => setMovementQuery(e.target.value)}
          />
          <select
            className={fieldClass}
            aria-label="Filter by movement type"
            value={movementTypeFilter}
            onChange={(e) => setMovementTypeFilter(e.target.value as MovementType | "")}
          >
            <option value="">All movements</option>
            {movementTypes.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          {(movementQuery.trim() || movementTypeFilter) && (
            <button
              type="button"
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
              onClick={() => {
                setMovementQuery("");
                setMovementTypeFilter("");
              }}
            >
              Clear filters
            </button>
          )}
        </div>

        <p className="mb-2 text-xs text-slate-500">
          {filteredMovements.length} {filteredMovements.length === 1 ? "movement" : "movements"}
        </p>

        <DataTable
          columns={movementColumns}
          rows={filteredMovements}
          emptyMessage="No matching stock movements."
        />
      </Card>

      {modalState.open && (
        <StockMovementFormModal
          items={allItems}
          defaultProductId={modalState.productId}
          defaultType={modalState.type}
          lockProduct={modalState.lockProduct}
          onSave={handleRecordMovement}
          onClose={() => setModalState({ open: false, type: "Stock in" })}
        />
      )}
    </div>
  );
}
