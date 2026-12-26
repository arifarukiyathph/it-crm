import { useRef, useState, type FormEvent } from "react";
import {
  saleStatuses,
  type Customer,
  type Product,
  type SaleInput,
  type SaleStatus,
} from "../../types";
import { fieldClass } from "../ui";
import {
  hasSaleErrors,
  toSaleInput,
  validateSaleForm,
  type SaleFormErrors,
  type SaleFormValues,
  type SaleLineDraft,
} from "./validation";

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

const round2 = (n: number) => Math.round(n * 100) / 100;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeLine(key: string): SaleLineDraft {
  return {
    key,
    productId: "",
    quantity: "1",
    sellingPrice: "",
  };
}

interface SaleFormProps {
  customers: Customer[];
  products: Product[];
  stockByProductId: Map<string, number>;
  initialValues?: SaleFormValues;
  submitLabel: string;
  onSubmit: (input: SaleInput) => Promise<void>;
  onCancel: () => void;
}

export default function SaleForm({
  customers,
  products,
  stockByProductId,
  initialValues,
  submitLabel,
  onSubmit,
  onCancel,
}: SaleFormProps) {
  const keyCounter = useRef(initialValues?.items.length ?? 1);
  const [values, setValues] = useState<SaleFormValues>(() =>
    initialValues ?? {
      customerId: "",
      date: todayIso(),
      discount: "0",
      status: "Pending",
      items: [makeLine("line-1")],
    },
  );
  const [errors, setErrors] = useState<SaleFormErrors>({ lines: {} });
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const productMap = new Map(products.map((p) => [p.id, p]));

  const revalidateIfNeeded = (nextValues: SaleFormValues) => {
    if (submittedOnce) {
      setErrors(validateSaleForm(nextValues));
    }
  };

  const updateHeader = <K extends "customerId" | "date" | "discount" | "status">(
    field: K,
    value: SaleFormValues[K],
  ) => {
    const nextValues = { ...values, [field]: value };
    setValues(nextValues);
    setFormError("");
    revalidateIfNeeded(nextValues);
  };

  const updateLine = (key: string, patch: Partial<SaleLineDraft>) => {
    const nextItems = values.items.map((line) => (line.key === key ? { ...line, ...patch } : line));
    const nextValues = { ...values, items: nextItems };
    setValues(nextValues);
    setFormError("");
    revalidateIfNeeded(nextValues);
  };

  const handleProductChange = (key: string, productId: string) => {
    const selectedProduct = productMap.get(productId);
    updateLine(
      key,
      selectedProduct
        ? { productId, sellingPrice: String(selectedProduct.sellingPrice) }
        : { productId },
    );
  };

  const addLine = () => {
    keyCounter.current += 1;
    const nextValues = {
      ...values,
      items: [...values.items, makeLine(`line-${keyCounter.current}`)],
    };
    setValues(nextValues);
    revalidateIfNeeded(nextValues);
  };

  const removeLine = (key: string) => {
    if (values.items.length <= 1) return;
    const nextValues = {
      ...values,
      items: values.items.filter((line) => line.key !== key),
    };
    setValues(nextValues);
    revalidateIfNeeded(nextValues);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");
    setSubmittedOnce(true);

    const validationErrors = validateSaleForm(values);
    setErrors(validationErrors);
    if (hasSaleErrors(validationErrors)) return;

    setSubmitting(true);
    try {
      await onSubmit(toSaleInput(values));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save sale.");
    } finally {
      setSubmitting(false);
    }
  };

  const subtotal = round2(
    values.items.reduce((sum, line) => {
      const qty = /^\d+$/.test(line.quantity.trim()) ? Number(line.quantity.trim()) : 0;
      const price = Number.isFinite(Number(line.sellingPrice)) ? Math.max(0, Number(line.sellingPrice)) : 0;
      return sum + round2(qty * price);
    }, 0),
  );
  const rawDiscount = Number.isFinite(Number(values.discount)) ? Math.max(0, Number(values.discount)) : 0;
  const clampedDiscount = Math.min(round2(rawDiscount), subtotal);
  const taxableAmount = round2(subtotal - clampedDiscount);
  const ratio = subtotal > 0 ? taxableAmount / subtotal : 0;

  const gstTotal = round2(
    values.items.reduce((sum, line) => {
      const product = productMap.get(line.productId);
      const gstPercent = product?.gstPercent ?? 0;
      const qty = /^\d+$/.test(line.quantity.trim()) ? Number(line.quantity.trim()) : 0;
      const price = Number.isFinite(Number(line.sellingPrice)) ? Math.max(0, Number(line.sellingPrice)) : 0;
      const lineSub = round2(qty * price);
      return sum + round2(lineSub * ratio * (gstPercent / 100));
    }, 0),
  );
  const grandTotal = round2(taxableAmount + gstTotal);

  const errBorder = (hasErr?: string) => (hasErr ? "border-red-500 focus:border-red-500 focus:ring-red-200" : "");

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </p>
      )}

      {values.sourceQuotationId && (
        <p className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800">
          Converting from Accepted quotation <strong className="font-mono">{values.sourceQuotationId}</strong>. Each Accepted quotation can be converted only once.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="sale-customer" className="mb-1 block text-sm font-medium text-ink">
            Customer <span className="text-red-600">*</span>
          </label>
          <select
            id="sale-customer"
            name="customerId"
            className={`${fieldClass} w-full ${errBorder(errors.customerId)}`}
            value={values.customerId}
            disabled={Boolean(values.sourceQuotationId)}
            onChange={(e) => updateHeader("customerId", e.target.value)}
            aria-invalid={Boolean(errors.customerId)}
          >
            <option value="">Select customer…</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} — {c.name}
                {c.companyName ? ` (${c.companyName})` : ""}
              </option>
            ))}
          </select>
          {errors.customerId && <p className="mt-1 text-xs text-red-600">{errors.customerId}</p>}
        </div>

        <div>
          <label htmlFor="sale-date" className="mb-1 block text-sm font-medium text-ink">
            Sale date <span className="text-red-600">*</span>
          </label>
          <input
            id="sale-date"
            name="date"
            type="date"
            className={`${fieldClass} w-full tabular-nums ${errBorder(errors.date)}`}
            value={values.date}
            onChange={(e) => updateHeader("date", e.target.value)}
            aria-invalid={Boolean(errors.date)}
          />
          {errors.date && <p className="mt-1 text-xs text-red-600">{errors.date}</p>}
        </div>

        <div>
          <label htmlFor="sale-discount" className="mb-1 block text-sm font-medium text-ink">
            Discount (₹)
          </label>
          <input
            id="sale-discount"
            name="discount"
            type="number"
            min="0"
            step="0.01"
            className={`${fieldClass} w-full tabular-nums ${errBorder(errors.discount)}`}
            placeholder="0.00"
            value={values.discount}
            onChange={(e) => updateHeader("discount", e.target.value)}
            aria-invalid={Boolean(errors.discount)}
          />
          {errors.discount ? (
            <p className="mt-1 text-xs text-red-600">{errors.discount}</p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">Applied before GST across all line items.</p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="sale-status" className="mb-1 block text-sm font-medium text-ink">
            Status <span className="text-red-600">*</span>
          </label>
          <select
            id="sale-status"
            name="status"
            className={`${fieldClass} w-full ${errBorder(errors.status)}`}
            value={values.status}
            onChange={(e) => updateHeader("status", e.target.value as SaleStatus)}
            aria-invalid={Boolean(errors.status)}
          >
            {saleStatuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          {errors.status && <p className="mt-1 text-xs text-red-600">{errors.status}</p>}
        </div>
      </div>

      {values.status === "Completed" && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Saving as <strong>Completed</strong> will deduct these quantities from Inventory (blocked if stock is insufficient) and lock this sale from future edits or deletion.
        </p>
      )}

      <div className="space-y-3 rounded-md border border-slate-200 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink">Products</h3>
          <button
            type="button"
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-slate-50"
            onClick={addLine}
          >
            + Add product line
          </button>
        </div>

        {errors.items && <p className="text-xs text-red-600">{errors.items}</p>}

        <div className="space-y-3">
          {values.items.map((line, index) => {
            const lineErr = errors.lines[line.key] ?? {};
            const product = productMap.get(line.productId);
            const gstPercent = product?.gstPercent ?? null;
            const available = line.productId ? stockByProductId.get(line.productId) : undefined;
            const qty = /^\d+$/.test(line.quantity.trim()) ? Number(line.quantity.trim()) : 0;
            const price = Number.isFinite(Number(line.sellingPrice)) ? Math.max(0, Number(line.sellingPrice)) : 0;
            const lineSub = round2(qty * price);
            const shortStock = available !== undefined && qty > available;

            return (
              <div key={line.key} className="rounded-md bg-slate-50 p-3">
                <div className="grid gap-2 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Product #{index + 1} <span className="text-red-600">*</span>
                    </label>
                    <select
                      aria-label={`Product line ${index + 1}`}
                      className={`${fieldClass} w-full ${errBorder(lineErr.productId)}`}
                      value={line.productId}
                      onChange={(e) => handleProductChange(line.key, e.target.value)}
                      aria-invalid={Boolean(lineErr.productId)}
                    >
                      <option value="">Select product…</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.id} — {p.name} (Stock: {stockByProductId.get(p.id) ?? 0})
                        </option>
                      ))}
                    </select>
                    {lineErr.productId && <p className="mt-1 text-xs text-red-600">{lineErr.productId}</p>}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Qty <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      aria-label={`Quantity line ${index + 1}`}
                      className={`${fieldClass} w-full tabular-nums ${errBorder(lineErr.quantity)}`}
                      value={line.quantity}
                      onChange={(e) => updateLine(line.key, { quantity: e.target.value })}
                      aria-invalid={Boolean(lineErr.quantity)}
                    />
                    {lineErr.quantity && <p className="mt-1 text-xs text-red-600">{lineErr.quantity}</p>}
                  </div>

                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Selling price (₹) <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      aria-label={`Selling price line ${index + 1}`}
                      className={`${fieldClass} w-full tabular-nums ${errBorder(lineErr.sellingPrice)}`}
                      placeholder="0.00"
                      value={line.sellingPrice}
                      onChange={(e) => updateLine(line.key, { sellingPrice: e.target.value })}
                      aria-invalid={Boolean(lineErr.sellingPrice)}
                    />
                    {lineErr.sellingPrice && <p className="mt-1 text-xs text-red-600">{lineErr.sellingPrice}</p>}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      GST (product)
                    </label>
                    <div className="rounded-md border border-slate-200 bg-slate-100 px-3 py-2 text-sm tabular-nums text-slate-700">
                      {gstPercent !== null ? `${gstPercent}%` : "—"}
                    </div>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-slate-600">
                    <span>
                      Line amount: <strong className="tabular-nums text-ink">{inr(lineSub)}</strong>
                    </span>
                    {available !== undefined && (
                      <span className={shortStock ? "font-medium text-red-600" : "text-slate-500"}>
                        · Available: {available}
                        {shortStock ? " (insufficient to complete)" : ""}
                      </span>
                    )}
                  </div>
                  {values.items.length > 1 && (
                    <button
                      type="button"
                      className="text-red-600 hover:text-red-800 hover:underline"
                      onClick={() => removeLine(line.key)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <dl className="ml-auto max-w-xs space-y-1 border-t border-slate-200 pt-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">Subtotal</dt>
            <dd className="tabular-nums text-ink">{inr(subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">Discount</dt>
            <dd className="tabular-nums text-ink">− {inr(clampedDiscount)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">Taxable amount</dt>
            <dd className="tabular-nums text-ink">{inr(taxableAmount)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">GST total</dt>
            <dd className="tabular-nums text-ink">{inr(gstTotal)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-slate-200 pt-1.5 font-semibold">
            <dt className="text-ink">Grand total</dt>
            <dd className="tabular-nums text-ink">{inr(grandTotal)}</dd>
          </div>
        </dl>
      </div>

      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
        <button
          type="button"
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-slate-50 disabled:opacity-60"
          disabled={submitting}
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90 disabled:opacity-60"
          disabled={submitting}
        >
          {submitting ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
