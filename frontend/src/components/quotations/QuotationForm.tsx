import { useRef, useState, type FormEvent } from "react";
import {
  quotationStatuses,
  type Customer,
  type Product,
  type QuotationInput,
  type QuotationStatus,
} from "../../types";
import { fieldClass } from "../ui";
import {
  hasQuotationErrors,
  toQuotationInput,
  validateQuotationForm,
  type QuotationFormErrors,
  type QuotationFormValues,
  type QuotationLineDraft,
} from "./validation";

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);

const round2 = (n: number) => Math.round(n * 100) / 100;

function todayIso(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function makeLine(key: string): QuotationLineDraft {
  return {
    key,
    productId: "",
    quantity: "1",
    sellingPrice: "",
  };
}

interface QuotationFormProps {
  customers: Customer[];
  products: Product[];
  initialValues?: QuotationFormValues;
  submitLabel: string;
  onSubmit: (input: QuotationInput) => Promise<void>;
  onCancel: () => void;
}

export default function QuotationForm({
  customers,
  products,
  initialValues,
  submitLabel,
  onSubmit,
  onCancel,
}: QuotationFormProps) {
  const keyCounter = useRef(initialValues?.items.length ?? 1);
  const [values, setValues] = useState<QuotationFormValues>(() =>
    initialValues ?? {
      customerId: "",
      date: todayIso(0),
      validUntil: todayIso(15),
      discount: "0",
      status: "Draft",
      items: [makeLine("line-1")],
    },
  );
  const [errors, setErrors] = useState<QuotationFormErrors>({ lines: {} });
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const productMap = new Map(products.map((p) => [p.id, p]));

  const revalidateIfNeeded = (nextValues: QuotationFormValues) => {
    if (submittedOnce) {
      setErrors(validateQuotationForm(nextValues));
    }
  };

  const updateHeader = <K extends "customerId" | "date" | "validUntil" | "discount" | "status">(
    field: K,
    value: QuotationFormValues[K],
  ) => {
    const nextValues = { ...values, [field]: value };
    setValues(nextValues);
    setFormError("");
    revalidateIfNeeded(nextValues);
  };

  const updateLine = (key: string, patch: Partial<QuotationLineDraft>) => {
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

    const validationErrors = validateQuotationForm(values);
    setErrors(validationErrors);
    if (hasQuotationErrors(validationErrors)) return;

    setSubmitting(true);
    try {
      await onSubmit(toQuotationInput(values));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save quotation.");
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

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="qt-customer" className="mb-1 block text-sm font-medium text-ink">
            Customer <span className="text-red-600">*</span>
          </label>
          <select
            id="qt-customer"
            name="customerId"
            className={`${fieldClass} w-full ${errBorder(errors.customerId)}`}
            value={values.customerId}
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
          <label htmlFor="qt-date" className="mb-1 block text-sm font-medium text-ink">
            Quotation date <span className="text-red-600">*</span>
          </label>
          <input
            id="qt-date"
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
          <label htmlFor="qt-valid-until" className="mb-1 block text-sm font-medium text-ink">
            Valid until <span className="text-red-600">*</span>
          </label>
          <input
            id="qt-valid-until"
            name="validUntil"
            type="date"
            className={`${fieldClass} w-full tabular-nums ${errBorder(errors.validUntil)}`}
            value={values.validUntil}
            onChange={(e) => updateHeader("validUntil", e.target.value)}
            aria-invalid={Boolean(errors.validUntil)}
          />
          {errors.validUntil && <p className="mt-1 text-xs text-red-600">{errors.validUntil}</p>}
        </div>

        <div>
          <label htmlFor="qt-discount" className="mb-1 block text-sm font-medium text-ink">
            Discount (₹)
          </label>
          <input
            id="qt-discount"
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

        <div>
          <label htmlFor="qt-status" className="mb-1 block text-sm font-medium text-ink">
            Status <span className="text-red-600">*</span>
          </label>
          <select
            id="qt-status"
            name="status"
            className={`${fieldClass} w-full ${errBorder(errors.status)}`}
            value={values.status}
            onChange={(e) => updateHeader("status", e.target.value as QuotationStatus)}
            aria-invalid={Boolean(errors.status)}
          >
            {quotationStatuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          {errors.status && <p className="mt-1 text-xs text-red-600">{errors.status}</p>}
        </div>
      </div>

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
            const qty = /^\d+$/.test(line.quantity.trim()) ? Number(line.quantity.trim()) : 0;
            const price = Number.isFinite(Number(line.sellingPrice)) ? Math.max(0, Number(line.sellingPrice)) : 0;
            const lineSub = round2(qty * price);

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
                          {p.id} — {p.name} ({p.gstPercent}% GST)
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
                  <span className="text-slate-600">
                    Line amount (before discount/GST):{" "}
                    <strong className="tabular-nums text-ink">{inr(lineSub)}</strong>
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
