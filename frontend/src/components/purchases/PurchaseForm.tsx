import { useRef, useState, type FormEvent } from "react";
import {
  gstPercentages,
  purchaseStatuses,
  type Product,
  type PurchaseInput,
  type PurchaseStatus,
  type Supplier,
} from "../../types";
import { fieldClass } from "../ui";
import {
  hasPurchaseErrors,
  toPurchaseInput,
  validatePurchaseForm,
  type PurchaseFormErrors,
  type PurchaseFormValues,
  type PurchaseLineDraft,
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

function makeLine(key: string): PurchaseLineDraft {
  return {
    key,
    productId: "",
    quantity: "1",
    purchasePrice: "",
    gstPercent: "18",
  };
}

interface PurchaseFormProps {
  suppliers: Supplier[];
  products: Product[];
  initialValues?: PurchaseFormValues;
  submitLabel: string;
  onSubmit: (input: PurchaseInput) => Promise<void>;
  onCancel: () => void;
}

export default function PurchaseForm({
  suppliers,
  products,
  initialValues,
  submitLabel,
  onSubmit,
  onCancel,
}: PurchaseFormProps) {
  const keyCounter = useRef(initialValues?.items.length ?? 1);
  const [values, setValues] = useState<PurchaseFormValues>(() =>
    initialValues ?? {
      supplierId: "",
      date: todayIso(),
      status: "Ordered",
      items: [makeLine("line-1")],
    },
  );
  const [errors, setErrors] = useState<PurchaseFormErrors>({ lines: {} });
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const revalidateIfNeeded = (nextValues: PurchaseFormValues) => {
    if (submittedOnce) {
      setErrors(validatePurchaseForm(nextValues));
    }
  };

  const updateHeader = <K extends "supplierId" | "date" | "status">(
    field: K,
    value: PurchaseFormValues[K],
  ) => {
    const nextValues = { ...values, [field]: value };
    setValues(nextValues);
    setFormError("");
    revalidateIfNeeded(nextValues);
  };

  const updateLine = (key: string, patch: Partial<PurchaseLineDraft>) => {
    const nextItems = values.items.map((line) => (line.key === key ? { ...line, ...patch } : line));
    const nextValues = { ...values, items: nextItems };
    setValues(nextValues);
    setFormError("");
    revalidateIfNeeded(nextValues);
  };

  const handleProductChange = (key: string, productId: string) => {
    const selectedProduct = products.find((p) => p.id === productId);
    updateLine(
      key,
      selectedProduct
        ? {
            productId,
            purchasePrice: String(selectedProduct.purchasePrice),
            gstPercent: String(selectedProduct.gstPercent),
          }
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

    const validationErrors = validatePurchaseForm(values);
    setErrors(validationErrors);
    if (hasPurchaseErrors(validationErrors)) return;

    setSubmitting(true);
    try {
      await onSubmit(toPurchaseInput(values));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save purchase order.");
    } finally {
      setSubmitting(false);
    }
  };

  const totals = values.items.reduce(
    (acc, line) => {
      const qty = /^\d+$/.test(line.quantity.trim()) ? Number(line.quantity.trim()) : 0;
      const price = Number.isFinite(Number(line.purchasePrice)) ? Math.max(0, Number(line.purchasePrice)) : 0;
      const gst = Number.isFinite(Number(line.gstPercent)) ? Number(line.gstPercent) : 0;
      const sub = round2(qty * price);
      const tax = round2((sub * gst) / 100);
      return {
        subtotal: round2(acc.subtotal + sub),
        gstTotal: round2(acc.gstTotal + tax),
        total: round2(acc.total + sub + tax),
      };
    },
    { subtotal: 0, gstTotal: 0, total: 0 },
  );

  const errBorder = (hasErr?: string) => (hasErr ? "border-red-500 focus:border-red-500 focus:ring-red-200" : "");

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-1">
          <label htmlFor="po-supplier" className="mb-1 block text-sm font-medium text-ink">
            Supplier <span className="text-red-600">*</span>
          </label>
          <select
            id="po-supplier"
            name="supplierId"
            className={`${fieldClass} w-full ${errBorder(errors.supplierId)}`}
            value={values.supplierId}
            onChange={(e) => updateHeader("supplierId", e.target.value)}
            aria-invalid={Boolean(errors.supplierId)}
          >
            <option value="">Select supplier…</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} — {s.companyName}
              </option>
            ))}
          </select>
          {errors.supplierId && <p className="mt-1 text-xs text-red-600">{errors.supplierId}</p>}
        </div>

        <div>
          <label htmlFor="po-date" className="mb-1 block text-sm font-medium text-ink">
            Date <span className="text-red-600">*</span>
          </label>
          <input
            id="po-date"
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
          <label htmlFor="po-status" className="mb-1 block text-sm font-medium text-ink">
            Status <span className="text-red-600">*</span>
          </label>
          <select
            id="po-status"
            name="status"
            className={`${fieldClass} w-full ${errBorder(errors.status)}`}
            value={values.status}
            onChange={(e) => updateHeader("status", e.target.value as PurchaseStatus)}
            aria-invalid={Boolean(errors.status)}
          >
            {purchaseStatuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          {errors.status && <p className="mt-1 text-xs text-red-600">{errors.status}</p>}
        </div>
      </div>

      {values.status === "Received" && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Saving as <strong>Received</strong> will add these product quantities to Inventory and lock this purchase from future edits or deletion.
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
            const qty = /^\d+$/.test(line.quantity.trim()) ? Number(line.quantity.trim()) : 0;
            const price = Number.isFinite(Number(line.purchasePrice)) ? Math.max(0, Number(line.purchasePrice)) : 0;
            const gst = Number.isFinite(Number(line.gstPercent)) ? Number(line.gstPercent) : 0;
            const lineSub = round2(qty * price);
            const lineTotal = round2(lineSub + (lineSub * gst) / 100);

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
                          {p.id} — {p.name}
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
                      Unit price (₹) <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      aria-label={`Purchase price line ${index + 1}`}
                      className={`${fieldClass} w-full tabular-nums ${errBorder(lineErr.purchasePrice)}`}
                      placeholder="0.00"
                      value={line.purchasePrice}
                      onChange={(e) => updateLine(line.key, { purchasePrice: e.target.value })}
                      aria-invalid={Boolean(lineErr.purchasePrice)}
                    />
                    {lineErr.purchasePrice && <p className="mt-1 text-xs text-red-600">{lineErr.purchasePrice}</p>}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      GST %
                    </label>
                    <select
                      aria-label={`GST line ${index + 1}`}
                      className={`${fieldClass} w-full tabular-nums ${errBorder(lineErr.gstPercent)}`}
                      value={line.gstPercent}
                      onChange={(e) => updateLine(line.key, { gstPercent: e.target.value })}
                    >
                      {gstPercentages.map((g) => (
                        <option key={g} value={String(g)}>{g}%</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600">
                    Line total (incl. GST): <strong className="tabular-nums text-ink">{inr(lineTotal)}</strong>
                  </span>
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
            <dd className="tabular-nums text-ink">{inr(totals.subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-600">GST total</dt>
            <dd className="tabular-nums text-ink">{inr(totals.gstTotal)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-slate-200 pt-1.5 font-semibold">
            <dt className="text-ink">Grand total</dt>
            <dd className="tabular-nums text-ink">{inr(totals.total)}</dd>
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
