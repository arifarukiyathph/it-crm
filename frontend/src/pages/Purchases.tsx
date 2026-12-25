import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import PurchaseFormModal from "../components/purchases/PurchaseFormModal";
import { PurchaseStatusBadge } from "../components/purchases/PurchaseStatusBadge";
import { Card, ConfirmDialog, StatCard, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { productService, purchaseService, supplierService } from "../services";
import {
  purchaseStatuses,
  type Product,
  type Purchase,
  type PurchaseFilters,
  type PurchaseInput,
  type PurchaseStatus,
  type Supplier,
} from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";

type Notice = { tone: "success" | "error"; text: string };

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

const columns: Column<Purchase>[] = [
  {
    header: "Purchase ID",
    cell: (p) => (
      <Link
        to={`/purchases/${encodeURIComponent(p.id)}`}
        className="whitespace-nowrap font-mono text-xs font-medium text-brand hover:underline"
      >
        {p.id}
      </Link>
    ),
  },
  {
    header: "Supplier",
    cell: (p) => (
      <div className="min-w-[170px]">
        {p.supplierExists ? (
          <Link
            to={`/suppliers/${encodeURIComponent(p.supplierId)}`}
            className="font-medium text-ink hover:text-brand hover:underline"
          >
            {p.supplierName}
          </Link>
        ) : (
          <span className="text-slate-500">{p.supplierName}</span>
        )}
        <p className="font-mono text-xs text-slate-500">{p.supplierId}</p>
      </div>
    ),
  },
  {
    header: "Date",
    cell: (p) => <span className="whitespace-nowrap tabular-nums text-slate-700">{p.date}</span>,
  },
  {
    header: "Items",
    cell: (p) => {
      const units = p.items.reduce((sum, i) => sum + i.quantity, 0);
      return (
        <span className="whitespace-nowrap text-slate-700 tabular-nums">
          {p.items.length} {p.items.length === 1 ? "item" : "items"} ({units} u)
        </span>
      );
    },
  },
  {
    header: "GST",
    className: "text-right",
    cell: (p) => <span className="whitespace-nowrap tabular-nums text-slate-700">{inr(p.gstTotal)}</span>,
  },
  {
    header: "Total",
    className: "text-right",
    cell: (p) => <span className="whitespace-nowrap font-semibold tabular-nums text-ink">{inr(p.total)}</span>,
  },
  {
    header: "Status",
    cell: (p) => <PurchaseStatusBadge status={p.status} />,
  },
];

export default function Purchases() {
  const location = useLocation();
  const navigate = useNavigate();

  const [allPurchases, setAllPurchases] = useState<Purchase[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [query, setQuery] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<PurchaseStatus | "">("");

  const [formModal, setFormModal] = useState<{ open: boolean; purchase?: Purchase }>({ open: false });
  const [receiveTarget, setReceiveTarget] = useState<Purchase>();
  const [receiving, setReceiving] = useState(false);
  const [receiveError, setReceiveError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Purchase>();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [notice, setNotice] = useState<Notice | null>(() => {
    const state = location.state as { notice?: Notice } | null;
    return state?.notice ?? null;
  });

  useEffect(() => {
    const state = location.state as { notice?: Notice } | null;
    if (state?.notice) {
      setNotice(state.notice);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  const loadData = useCallback(async (filters: PurchaseFilters) => {
    try {
      setLoadError("");
      const [summaryRows, filteredRows, supplierRows, productRows] = await Promise.all([
        purchaseService.list(),
        purchaseService.list(filters),
        supplierService.list(),
        productService.list(),
      ]);
      setAllPurchases(summaryRows);
      setPurchases(filteredRows);
      setSuppliers(supplierRows);
      setProducts(productRows);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load purchases.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData({ query, supplierId: supplierFilter, status: statusFilter });
  }, [loadData, query, supplierFilter, statusFilter]);

  const refresh = () => loadData({ query, supplierId: supplierFilter, status: statusFilter });

  const hasActiveFilters = Boolean(query.trim() || supplierFilter || statusFilter);
  const clearFilters = () => {
    setQuery("");
    setSupplierFilter("");
    setStatusFilter("");
  };

  const handleSavePurchase = async (input: PurchaseInput) => {
    if (formModal.purchase) {
      const updated = await purchaseService.update(formModal.purchase.id, input);
      setNotice({
        tone: "success",
        text:
          updated.status === "Received"
            ? `Updated "${updated.id}" and added quantities to Inventory.`
            : `Updated purchase "${updated.id}".`,
      });
    } else {
      const created = await purchaseService.create(input);
      setNotice({
        tone: "success",
        text:
          created.status === "Received"
            ? `Created "${created.id}" as Received and added quantities to Inventory.`
            : `Created purchase "${created.id}".`,
      });
    }
    setFormModal({ open: false });
    await refresh();
  };

  const handleConfirmReceive = async () => {
    if (!receiveTarget) return;
    setReceiving(true);
    setReceiveError("");
    try {
      const updated = await purchaseService.markReceived(receiveTarget.id);
      const totalUnits = updated.items.reduce((sum, i) => sum + i.quantity, 0);
      setNotice({
        tone: "success",
        text: `Marked "${updated.id}" as Received. Added ${totalUnits} unit(s) to Inventory and stock history.`,
      });
      setReceiveTarget(undefined);
      await refresh();
    } catch (err) {
      setReceiveError(err instanceof Error ? err.message : "Could not mark purchase as received.");
    } finally {
      setReceiving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await purchaseService.remove(deleteTarget.id);
      setNotice({ tone: "success", text: `Deleted purchase "${deleteTarget.id}".` });
      setDeleteTarget(undefined);
      await refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete purchase.");
    } finally {
      setDeleting(false);
    }
  };

  const totalCount = allPurchases.length;
  const orderedCount = allPurchases.filter((p) => p.status === "Ordered").length;
  const receivedCount = allPurchases.filter((p) => p.status === "Received").length;
  const receivedValue = allPurchases
    .filter((p) => p.status === "Received")
    .reduce((sum, p) => sum + p.total, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Purchases</h1>
          <p className="text-sm text-slate-500">
            {useMock
              ? "Showing sample data · Manage supplier purchase orders and receive stock into Inventory"
              : "Manage supplier purchase orders and receive stock into Inventory"}
          </p>
        </div>
        <button
          type="button"
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90 disabled:opacity-60"
          disabled={!suppliers.length || !products.length}
          title={
            !suppliers.length || !products.length
              ? "Add at least one supplier and one product first"
              : undefined
          }
          onClick={() => setFormModal({ open: true })}
        >
          + Add purchase
        </button>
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
        <StatCard label="Total purchases" value={String(totalCount)} note="All purchase orders" />
        <StatCard label="Ordered" value={String(orderedCount)} note="Awaiting delivery" />
        <StatCard label="Received" value={String(receivedCount)} note="Added to inventory" />
        <StatCard label="Received value" value={inr(receivedValue)} note="Total incl. GST" />
      </div>

      <Card title="Purchase orders">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search PO ID, supplier, product…"
            aria-label="Search purchases"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className={fieldClass}
            aria-label="Filter by supplier"
            value={supplierFilter}
            onChange={(e) => setSupplierFilter(e.target.value)}
          >
            <option value="">All suppliers</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.companyName}
              </option>
            ))}
          </select>
          <select
            className={fieldClass}
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PurchaseStatus | "")}
          >
            <option value="">All statuses</option>
            {purchaseStatuses.map((s) => (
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
            ? "Loading purchases…"
            : hasActiveFilters
              ? `Showing ${purchases.length} of ${totalCount} purchases`
              : `${totalCount} ${totalCount === 1 ? "purchase" : "purchases"}`}
        </p>

        {loadError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load purchases: {loadError}{" "}
            <button type="button" className="font-medium underline" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading purchases…</p>
        ) : (
          <DataTable
            columns={columns}
            rows={purchases}
            emptyMessage={
              totalCount === 0
                ? 'No purchases yet. Click "+ Add purchase" to create your first order.'
                : "No matching purchases. Change the search or filters."
            }
            renderActions={(p) => (
              <div className="inline-flex items-center justify-end gap-3">
                <Link to={`/purchases/${encodeURIComponent(p.id)}`} className="font-medium text-brand hover:underline">
                  View
                </Link>
                {p.status === "Ordered" && (
                  <button
                    type="button"
                    className="font-medium text-emerald-700 hover:text-emerald-900 hover:underline"
                    onClick={() => {
                      setReceiveError("");
                      setReceiveTarget(p);
                    }}
                  >
                    Receive
                  </button>
                )}
                {p.status !== "Received" ? (
                  <>
                    <button
                      type="button"
                      className="text-slate-700 hover:text-ink hover:underline"
                      onClick={() => setFormModal({ open: true, purchase: p })}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="text-red-600 hover:text-red-800 hover:underline"
                      onClick={() => {
                        setDeleteError("");
                        setDeleteTarget(p);
                      }}
                    >
                      Delete
                    </button>
                  </>
                ) : (
                  <span className="text-xs text-slate-400">Locked</span>
                )}
              </div>
            )}
          />
        )}
      </Card>

      {formModal.open && (
        <PurchaseFormModal
          purchase={formModal.purchase}
          suppliers={suppliers}
          products={products}
          onSave={handleSavePurchase}
          onClose={() => setFormModal({ open: false })}
        />
      )}

      {receiveTarget && (
        <ConfirmDialog
          title="Mark purchase as received"
          message={`Mark "${receiveTarget.id}" from ${receiveTarget.supplierName} as Received? This will add all line item quantities to Inventory and stock history once, and lock the purchase from future edits or deletion.`}
          confirmLabel="Mark received"
          busy={receiving}
          error={receiveError}
          onConfirm={() => void handleConfirmReceive()}
          onCancel={() => {
            if (!receiving) {
              setReceiveError("");
              setReceiveTarget(undefined);
            }
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete purchase"
          message={`Delete "${deleteTarget.id}" (${deleteTarget.supplierName})? This action cannot be undone.`}
          confirmLabel="Delete purchase"
          busy={deleting}
          error={deleteError}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => {
            if (!deleting) {
              setDeleteError("");
              setDeleteTarget(undefined);
            }
          }}
        />
      )}
    </div>
  );
}
