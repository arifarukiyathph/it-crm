import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import QuotationPickerModal from "../components/sales/QuotationPickerModal";
import SaleFormModal from "../components/sales/SaleFormModal";
import { SaleStatusBadge } from "../components/sales/SaleStatusBadge";
import { Card, ConfirmDialog, StatCard, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import {
  customerService,
  inventoryService,
  productService,
  quotationService,
  saleService,
} from "../services";
import {
  saleStatuses,
  type Customer,
  type Product,
  type Quotation,
  type Sale,
  type SaleFilters,
  type SaleInput,
  type SaleStatus,
} from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";

type Notice = { tone: "success" | "error"; text: string };

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

const columns: Column<Sale>[] = [
  {
    header: "Sale ID",
    cell: (s) => (
      <div className="whitespace-nowrap">
        <Link
          to={`/sales/${encodeURIComponent(s.id)}`}
          className="font-mono text-xs font-medium text-brand hover:underline"
        >
          {s.id}
        </Link>
        {s.sourceQuotationId && (
          <p className="font-mono text-[11px] text-slate-500">From {s.sourceQuotationId}</p>
        )}
      </div>
    ),
  },
  {
    header: "Customer",
    cell: (s) => (
      <div className="min-w-[160px]">
        {s.customerExists ? (
          <Link
            to={`/customers/${encodeURIComponent(s.customerId)}`}
            className="font-medium text-ink hover:text-brand hover:underline"
          >
            {s.customerName}
          </Link>
        ) : (
          <span className="text-slate-500">{s.customerName}</span>
        )}
        <p className="font-mono text-xs text-slate-500">{s.customerId}</p>
      </div>
    ),
  },
  {
    header: "Date",
    cell: (s) => <span className="whitespace-nowrap tabular-nums text-slate-700">{s.date}</span>,
  },
  {
    header: "Discount",
    className: "text-right",
    cell: (s) =>
      s.discount > 0 ? (
        <span className="whitespace-nowrap tabular-nums text-slate-700">{inr(s.discount)}</span>
      ) : (
        <span className="whitespace-nowrap text-xs text-slate-400">—</span>
      ),
  },
  {
    header: "GST",
    className: "text-right",
    cell: (s) => <span className="whitespace-nowrap tabular-nums text-slate-700">{inr(s.gstTotal)}</span>,
  },
  {
    header: "Total",
    className: "text-right",
    cell: (s) => <span className="whitespace-nowrap font-semibold tabular-nums text-ink">{inr(s.total)}</span>,
  },
  {
    header: "Status",
    cell: (s) => <SaleStatusBadge status={s.status} />,
  },
];

export default function Sales() {
  const location = useLocation();
  const navigate = useNavigate();

  const [allSales, setAllSales] = useState<Sale[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [acceptedQuotations, setAcceptedQuotations] = useState<Quotation[]>([]);
  const [stockByProductId, setStockByProductId] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [query, setQuery] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<SaleStatus | "">("");

  const [pickerOpen, setPickerOpen] = useState(false);
  const [formModal, setFormModal] = useState<{
    open: boolean;
    sale?: Sale;
    sourceQuotation?: Quotation;
  }>({ open: false });
  const [completeTarget, setCompleteTarget] = useState<Sale>();
  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Sale>();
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

  const loadData = useCallback(async (filters: SaleFilters) => {
    try {
      setLoadError("");
      const [summaryRows, filteredRows, customerRows, productRows, inventoryRows, acceptedRows] =
        await Promise.all([
          saleService.list(),
          saleService.list(filters),
          customerService.list(),
          productService.list(),
          inventoryService.list(),
          quotationService.list({ status: "Accepted" }),
        ]);
      setAllSales(summaryRows);
      setSales(filteredRows);
      setCustomers(customerRows);
      setProducts(productRows);
      setAcceptedQuotations(acceptedRows);
      setStockByProductId(new Map(inventoryRows.map((i) => [i.productId, i.currentStock])));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load sales.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData({ query, customerId: customerFilter, status: statusFilter });
  }, [loadData, query, customerFilter, statusFilter]);

  const refresh = () => loadData({ query, customerId: customerFilter, status: statusFilter });

  const hasActiveFilters = Boolean(query.trim() || customerFilter || statusFilter);
  const clearFilters = () => {
    setQuery("");
    setCustomerFilter("");
    setStatusFilter("");
  };

  const handleSaveSale = async (input: SaleInput) => {
    if (formModal.sale) {
      const updated = await saleService.update(formModal.sale.id, input);
      setNotice({
        tone: "success",
        text:
          updated.status === "Completed"
            ? `Updated "${updated.id}" and deducted quantities from Inventory.`
            : `Updated sale "${updated.id}".`,
      });
    } else {
      const created = await saleService.create(input);
      setNotice({
        tone: "success",
        text:
          created.status === "Completed"
            ? `Created "${created.id}" as Completed and deducted quantities from Inventory.`
            : `Created sale "${created.id}".`,
      });
    }
    setFormModal({ open: false });
    await refresh();
  };

  const handleConfirmComplete = async () => {
    if (!completeTarget) return;
    setCompleting(true);
    setCompleteError("");
    try {
      const updated = await saleService.markCompleted(completeTarget.id);
      const totalUnits = updated.items.reduce((sum, i) => sum + i.quantity, 0);
      setNotice({
        tone: "success",
        text: `Completed "${updated.id}". Deducted ${totalUnits} unit(s) from Inventory and added stock history.`,
      });
      setCompleteTarget(undefined);
      await refresh();
    } catch (err) {
      setCompleteError(err instanceof Error ? err.message : "Could not complete sale.");
    } finally {
      setCompleting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await saleService.remove(deleteTarget.id);
      setNotice({ tone: "success", text: `Deleted sale "${deleteTarget.id}".` });
      setDeleteTarget(undefined);
      await refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete sale.");
    } finally {
      setDeleting(false);
    }
  };

  const convertedByQuotationId = new Map(
    allSales
      .filter((s) => Boolean(s.sourceQuotationId))
      .map((s) => [s.sourceQuotationId!, s.id]),
  );

  const totalCount = allSales.length;
  const pendingCount = allSales.filter((s) => s.status === "Pending").length;
  const completedCount = allSales.filter((s) => s.status === "Completed").length;
  const completedRevenue = allSales
    .filter((s) => s.status === "Completed")
    .reduce((sum, s) => sum + s.total, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Sales</h1>
          <p className="text-sm text-slate-500">
            {useMock
              ? "Showing sample data · Manage sales orders, convert Accepted quotations, and sync Inventory on completion"
              : "Manage sales orders, convert Accepted quotations, and sync Inventory on completion"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-slate-50 disabled:opacity-60"
            disabled={!customers.length || !products.length}
            onClick={() => setPickerOpen(true)}
          >
            From quotation
          </button>
          <button
            type="button"
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90 disabled:opacity-60"
            disabled={!customers.length || !products.length}
            onClick={() => setFormModal({ open: true })}
          >
            + Add sale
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
        <StatCard label="Total sales" value={String(totalCount)} note="All sales records" />
        <StatCard label="Pending" value={String(pendingCount)} note="Awaiting completion" />
        <StatCard label="Completed" value={String(completedCount)} note="Deducted from inventory" />
        <StatCard label="Completed revenue" value={inr(completedRevenue)} note="Total incl. GST" />
      </div>

      <Card title="Sales orders">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search sale ID, customer, quotation, product…"
            aria-label="Search sales"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className={fieldClass}
            aria-label="Filter by customer"
            value={customerFilter}
            onChange={(e) => setCustomerFilter(e.target.value)}
          >
            <option value="">All customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            className={fieldClass}
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as SaleStatus | "")}
          >
            <option value="">All statuses</option>
            {saleStatuses.map((s) => (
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
            ? "Loading sales…"
            : hasActiveFilters
              ? `Showing ${sales.length} of ${totalCount} sales`
              : `${totalCount} ${totalCount === 1 ? "sale" : "sales"}`}
        </p>

        {loadError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load sales: {loadError}{" "}
            <button type="button" className="font-medium underline" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading sales…</p>
        ) : (
          <DataTable
            columns={columns}
            rows={sales}
            emptyMessage={
              totalCount === 0
                ? 'No sales yet. Click "+ Add sale" or "From quotation" to create your first sale.'
                : "No matching sales. Change the search or filters."
            }
            renderActions={(s) => (
              <div className="inline-flex items-center justify-end gap-3">
                <Link to={`/sales/${encodeURIComponent(s.id)}`} className="font-medium text-brand hover:underline">
                  View
                </Link>
                {s.status === "Pending" && (
                  <button
                    type="button"
                    className="font-medium text-emerald-700 hover:text-emerald-900 hover:underline"
                    onClick={() => {
                      setCompleteError("");
                      setCompleteTarget(s);
                    }}
                  >
                    Complete
                  </button>
                )}
                {s.status !== "Completed" ? (
                  <>
                    <button
                      type="button"
                      className="text-slate-700 hover:text-ink hover:underline"
                      onClick={() => setFormModal({ open: true, sale: s })}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="text-red-600 hover:text-red-800 hover:underline"
                      onClick={() => {
                        setDeleteError("");
                        setDeleteTarget(s);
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

      {pickerOpen && (
        <QuotationPickerModal
          acceptedQuotations={acceptedQuotations}
          convertedByQuotationId={convertedByQuotationId}
          onSelect={(qt) => {
            setPickerOpen(false);
            setFormModal({ open: true, sourceQuotation: qt });
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}

      {formModal.open && (
        <SaleFormModal
          sale={formModal.sale}
          sourceQuotation={formModal.sourceQuotation}
          customers={customers}
          products={products}
          stockByProductId={stockByProductId}
          onSave={handleSaveSale}
          onClose={() => setFormModal({ open: false })}
        />
      )}

      {completeTarget && (
        <ConfirmDialog
          title="Complete sale"
          message={`Mark "${completeTarget.id}" (${completeTarget.customerName}) as Completed? Quantities will be deducted from Inventory and stock history once (blocked if stock is insufficient), and this sale will be locked from edits or deletion.`}
          confirmLabel="Mark completed"
          busy={completing}
          error={completeError}
          onConfirm={() => void handleConfirmComplete()}
          onCancel={() => {
            if (!completing) {
              setCompleteError("");
              setCompleteTarget(undefined);
            }
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete sale"
          message={`Delete "${deleteTarget.id}" (${deleteTarget.customerName})? This action cannot be undone.`}
          confirmLabel="Delete sale"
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
