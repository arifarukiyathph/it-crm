import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import ProductFormModal from "../components/products/ProductFormModal";
import { Card, ConfirmDialog, StatCard, StatusBadge, fieldClass } from "../components/ui";
import DataTable, { type Column } from "../components/ui/DataTable";
import { productService } from "../services";
import {
  gstPercentages,
  productCategories,
  productStatuses,
  type GstPercentage,
  type Product,
  type ProductCategory,
  type ProductFilters,
  type ProductInput,
  type ProductStatus,
} from "../types";

const useMock = import.meta.env.VITE_USE_MOCK !== "false";

type Notice = { tone: "success" | "error"; text: string };

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

const formatWarranty = (months: number) => {
  if (months === 0) return "None";
  if (months % 12 === 0) {
    const yrs = months / 12;
    return `${months} mo (${yrs} ${yrs === 1 ? "yr" : "yrs"})`;
  }
  return `${months} mo`;
};

function compareProductIds(a: Product, b: Product): number {
  const numA = Number.parseInt(a.id.replace(/\D+/g, ""), 10);
  const numB = Number.parseInt(b.id.replace(/\D+/g, ""), 10);
  if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) {
    return numA - numB;
  }
  return a.id.localeCompare(b.id);
}

const columns: Column<Product>[] = [
  {
    header: "Product ID",
    cell: (p) => (
      <Link
        to={`/products/${encodeURIComponent(p.id)}`}
        className="whitespace-nowrap font-mono text-xs font-medium text-brand hover:underline"
      >
        {p.id}
      </Link>
    ),
  },
  {
    header: "Product",
    cell: (p) => (
      <div className="min-w-[180px]">
        <Link
          to={`/products/${encodeURIComponent(p.id)}`}
          className="font-medium text-ink hover:text-brand hover:underline"
        >
          {p.name}
        </Link>
        <p className="font-mono text-xs text-slate-500">{p.code}</p>
      </div>
    ),
  },
  {
    header: "Category",
    cell: (p) => <span className="whitespace-nowrap text-slate-700">{p.category}</span>,
  },
  {
    header: "Brand",
    cell: (p) => <span className="whitespace-nowrap text-slate-700">{p.brand}</span>,
  },
  {
    header: "Purchase price",
    className: "text-right",
    cell: (p) => <span className="whitespace-nowrap tabular-nums text-slate-700">{inr(p.purchasePrice)}</span>,
  },
  {
    header: "Selling price",
    className: "text-right",
    cell: (p) => <span className="whitespace-nowrap tabular-nums font-medium text-ink">{inr(p.sellingPrice)}</span>,
  },
  {
    header: "GST",
    className: "text-right",
    cell: (p) => <span className="whitespace-nowrap tabular-nums text-slate-700">{p.gstPercent}%</span>,
  },
  {
    header: "Warranty",
    cell: (p) => <span className="whitespace-nowrap tabular-nums text-slate-700">{formatWarranty(p.warrantyMonths)}</span>,
  },
  {
    header: "Status",
    cell: (p) => <StatusBadge status={p.status} />,
  },
];

export default function Products() {
  const location = useLocation();
  const navigate = useNavigate();

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | "">("");
  const [brandFilter, setBrandFilter] = useState("");
  const [gstFilter, setGstFilter] = useState<GstPercentage | "">("");
  const [statusFilter, setStatusFilter] = useState<ProductStatus | "">("");

  const [formModal, setFormModal] = useState<{ open: boolean; product?: Product }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<Product>();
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

  const loadData = useCallback(async (filters: ProductFilters) => {
    try {
      setLoadError("");
      const [summaryRows, filteredRows] = await Promise.all([
        productService.list(),
        productService.list(filters),
      ]);
      setAllProducts(summaryRows);
      setProducts([...filteredRows].sort(compareProductIds));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load products.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData({
      query,
      category: categoryFilter,
      brand: brandFilter,
      gstPercent: gstFilter,
      status: statusFilter,
    });
  }, [loadData, query, categoryFilter, brandFilter, gstFilter, statusFilter]);

  const hasActiveFilters = Boolean(
    query.trim() || categoryFilter || brandFilter || gstFilter !== "" || statusFilter,
  );

  const clearFilters = () => {
    setQuery("");
    setCategoryFilter("");
    setBrandFilter("");
    setGstFilter("");
    setStatusFilter("");
  };

  const refresh = () =>
    loadData({
      query,
      category: categoryFilter,
      brand: brandFilter,
      gstPercent: gstFilter,
      status: statusFilter,
    });

  const handleSaveProduct = async (input: ProductInput) => {
    if (formModal.product) {
      const updated = await productService.update(formModal.product.id, input);
      setNotice({ tone: "success", text: `Updated product "${updated.name}" (${updated.id}).` });
    } else {
      const created = await productService.create(input);
      setNotice({ tone: "success", text: `Added product "${created.name}" (${created.id}).` });
    }
    setFormModal({ open: false });
    await refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await productService.remove(deleteTarget.id);
      setNotice({ tone: "success", text: `Deleted product "${deleteTarget.name}" (${deleteTarget.id}).` });
      setDeleteTarget(undefined);
      await refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete product.");
    } finally {
      setDeleting(false);
    }
  };

  const brands = Array.from(new Set(allProducts.map((p) => p.brand))).sort((a, b) =>
    a.localeCompare(b),
  );
  const totalCount = allProducts.length;
  const activeCount = allProducts.filter((p) => p.status === "Active").length;
  const inactiveCount = allProducts.filter((p) => p.status === "Inactive").length;
  const categoryCount = new Set(allProducts.map((p) => p.category)).size;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Products</h1>
          <p className="text-sm text-slate-500">
            {useMock
              ? "Showing sample data · Manage product catalog, pricing, GST, and warranty details"
              : "Manage product catalog, pricing, GST, and warranty details"}
          </p>
        </div>
        <button
          type="button"
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
          onClick={() => setFormModal({ open: true })}
        >
          + Add product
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
        <StatCard label="Total products" value={String(totalCount)} note="All catalog records" />
        <StatCard label="Active products" value={String(activeCount)} note="Available for sale" />
        <StatCard label="Inactive products" value={String(inactiveCount)} note="Hidden or discontinued" />
        <StatCard label="Categories" value={String(categoryCount)} note="Active catalog groups" />
      </div>

      <Card title="Product catalog">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            className={`${fieldClass} min-w-[220px] flex-1 sm:max-w-xs`}
            placeholder="Search ID, name, code, brand, category…"
            aria-label="Search products"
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
            aria-label="Filter by GST percentage"
            value={gstFilter === "" ? "" : String(gstFilter)}
            onChange={(e) =>
              setGstFilter(e.target.value === "" ? "" : (Number(e.target.value) as GstPercentage))
            }
          >
            <option value="">All GST</option>
            {gstPercentages.map((g) => (
              <option key={g} value={String(g)}>{g}% GST</option>
            ))}
          </select>
          <select
            className={fieldClass}
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ProductStatus | "")}
          >
            <option value="">All statuses</option>
            {productStatuses.map((s) => (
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
            ? "Loading products…"
            : hasActiveFilters
              ? `Showing ${products.length} of ${totalCount} products`
              : `${totalCount} ${totalCount === 1 ? "product" : "products"}`}
        </p>

        {loadError ? (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load products: {loadError}{" "}
            <button type="button" className="font-medium underline" onClick={() => void refresh()}>
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-slate-500">Loading products…</p>
        ) : (
          <DataTable
            columns={columns}
            rows={products}
            emptyMessage={
              totalCount === 0
                ? 'No products yet. Click "+ Add product" to create your first record.'
                : "No matching products. Change the search or filters."
            }
            renderActions={(p) => (
              <div className="inline-flex items-center justify-end gap-3">
                <Link to={`/products/${encodeURIComponent(p.id)}`} className="font-medium text-brand hover:underline">
                  View
                </Link>
                <button
                  type="button"
                  className="text-slate-700 hover:text-ink hover:underline"
                  onClick={() => setFormModal({ open: true, product: p })}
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
              </div>
            )}
          />
        )}
      </Card>

      {formModal.open && (
        <ProductFormModal
          product={formModal.product}
          onSave={handleSaveProduct}
          onClose={() => setFormModal({ open: false })}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete product"
          message={`Delete "${deleteTarget.name}" (${deleteTarget.id})? This action cannot be undone.`}
          confirmLabel="Delete product"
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
