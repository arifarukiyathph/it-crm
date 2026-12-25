import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import ProductFormModal from "../components/products/ProductFormModal";
import { Card, ConfirmDialog, StatusBadge } from "../components/ui";
import { productService } from "../services";
import type { Product, ProductInput } from "../types";

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

function formatWarrantyLong(months: number): string {
  if (months === 0) return "No warranty";
  if (months % 12 === 0) {
    const yrs = months / 12;
    return `${months} months (${yrs} ${yrs === 1 ? "year" : "years"})`;
  }
  return `${months} ${months === 1 ? "month" : "months"}`;
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-b border-slate-100 py-2.5 last:border-0 sm:grid sm:grid-cols-3 sm:gap-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink sm:col-span-2 sm:mt-0">{value}</dd>
    </div>
  );
}

export default function ProductDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [product, setProduct] = useState<Product>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const loadProduct = useCallback(async () => {
    if (!id) {
      setError("Invalid product ID.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await productService.getById(id);
      setProduct(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load product details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  const handleSave = async (input: ProductInput) => {
    if (!product) return;
    const updated = await productService.update(product.id, input);
    setProduct(updated);
    setEditOpen(false);
    setNotice("Product details updated successfully.");
  };

  const handleDelete = async () => {
    if (!product) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await productService.remove(product.id);
      navigate("/products", {
        replace: true,
        state: {
          notice: {
            tone: "success",
            text: `Deleted product "${product.name}" (${product.id}).`,
          },
        },
      });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete product.");
      setDeleting(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading product details…</p>;
  }

  if (error || !product) {
    return (
      <div className="space-y-4">
        <Link to="/products" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to products
        </Link>
        <Card>
          <p role="alert" className="text-sm text-red-700">{error || "Product not found."}</p>
        </Card>
      </div>
    );
  }

  const gstAmount = (product.sellingPrice * product.gstPercent) / 100;
  const priceInclGst = product.sellingPrice + gstAmount;
  const marginAmount = product.sellingPrice - product.purchasePrice;
  const marginPercent = product.sellingPrice > 0 ? (marginAmount / product.sellingPrice) * 100 : null;

  return (
    <div className="space-y-4">
      <div>
        <Link to="/products" className="inline-block text-sm font-medium text-brand hover:underline">
          ← Back to products
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{product.name}</h1>
            <StatusBadge status={product.status} />
            <span className="whitespace-nowrap rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">
              {product.category}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 tabular-nums">
            Product ID: <span className="font-mono font-medium text-ink">{product.id}</span>
            {" · "}
            Code: <span className="font-mono">{product.code}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
            onClick={() => setEditOpen(true)}
          >
            Edit product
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
        <Card title="Product details">
          <dl>
            <DetailRow label="Product ID" value={<span className="font-mono font-medium">{product.id}</span>} />
            <DetailRow label="Product name" value={product.name} />
            <DetailRow label="Code (SKU)" value={<span className="font-mono">{product.code}</span>} />
            <DetailRow label="Category" value={product.category} />
            <DetailRow label="Brand" value={product.brand} />
            <DetailRow label="Warranty period" value={formatWarrantyLong(product.warrantyMonths)} />
          </dl>
        </Card>

        <Card title="Pricing & GST">
          <dl>
            <DetailRow
              label="Purchase price"
              value={<span className="tabular-nums">{inr(product.purchasePrice)}</span>}
            />
            <DetailRow
              label="Selling price"
              value={<span className="tabular-nums font-medium">{inr(product.sellingPrice)}</span>}
            />
            <DetailRow label="GST percentage" value={<span className="tabular-nums">{product.gstPercent}%</span>} />
            <DetailRow
              label="GST amount"
              value={<span className="tabular-nums">{inr(gstAmount)}</span>}
            />
            <DetailRow
              label="Selling price (incl. GST)"
              value={<span className="tabular-nums font-semibold">{inr(priceInclGst)}</span>}
            />
            <DetailRow
              label="Gross margin"
              value={
                <span className={`tabular-nums font-medium ${marginAmount < 0 ? "text-red-700" : "text-emerald-700"}`}>
                  {inr(marginAmount)}
                  {marginPercent !== null ? ` (${marginPercent.toFixed(1)}%)` : ""}
                </span>
              }
            />
          </dl>
        </Card>
      </div>

      <Card title="Record metadata">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Status</dt>
            <dd className="mt-1"><StatusBadge status={product.status} /></dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Created on</dt>
            <dd className="mt-1 text-sm tabular-nums text-ink">{product.createdAt}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Last updated</dt>
            <dd className="mt-1 text-sm tabular-nums text-ink">{product.updatedAt}</dd>
          </div>
        </dl>
      </Card>

      {editOpen && (
        <ProductFormModal
          product={product}
          onSave={handleSave}
          onClose={() => setEditOpen(false)}
        />
      )}

      {deleteOpen && (
        <ConfirmDialog
          title="Delete product"
          message={`Delete "${product.name}" (${product.id})? You will be redirected back to the product catalog.`}
          confirmLabel="Delete product"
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
