import { useState, type FormEvent } from "react";
import type { Customer, Product } from "../../types";
import { fieldClass } from "../ui";
import { validateAmcForm, type AmcFormErrors, type AmcFormValues } from "./validation";

function localTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDaysIso(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function oneYearEndIso(startDateStr: string): string {
  const [y, m, d] = startDateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y + 1, m - 1, d - 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function makeDefaultValues(): AmcFormValues {
  const start = localTodayIso();
  return {
    customerId: "",
    productIds: [],
    startDate: start,
    endDate: oneYearEndIso(start),
    amount: "",
    visitsIncluded: "4",
    notes: "",
    cancelled: false,
  };
}

interface AmcFormProps {
  customers: Customer[];
  products: Product[];
  mode: "create" | "edit" | "renew";
  initialValues?: AmcFormValues;
  submitLabel: string;
  onSubmit: (values: AmcFormValues) => Promise<void>;
  onCancel: () => void;
}

export default function AmcForm({
  customers,
  products,
  mode,
  initialValues,
  submitLabel,
  onSubmit,
  onCancel,
}: AmcFormProps) {
  const [values, setValues] = useState<AmcFormValues>(() => initialValues ?? makeDefaultValues());
  const [errors, setErrors] = useState<AmcFormErrors>({});
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isRenew = mode === "renew";

  const revalidateIfNeeded = (nextValues: AmcFormValues) => {
    if (submittedOnce) {
      setErrors(validateAmcForm(nextValues, isRenew));
    }
  };

  const updateField = <K extends keyof AmcFormValues>(field: K, value: AmcFormValues[K]) => {
    const nextValues = { ...values, [field]: value };
    setValues(nextValues);
    setFormError("");
    revalidateIfNeeded(nextValues);
  };

  const toggleProduct = (productId: string) => {
    if (isRenew) return;
    const exists = values.productIds.includes(productId);
    const nextIds = exists
      ? values.productIds.filter((id) => id !== productId)
      : [...values.productIds, productId];
    updateField("productIds", nextIds);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");
    setSubmittedOnce(true);

    const validationErrors = validateAmcForm(values, isRenew);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save AMC contract.");
    } finally {
      setSubmitting(false);
    }
  };

  const errBorder = (hasErr?: string) => (hasErr ? "border-red-500 focus:border-red-500 focus:ring-red-200" : "");

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </p>
      )}

      {isRenew && (
        <p className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800">
          Renewing creates a new AMC contract with the same customer and covered products. The previous contract stays preserved in history.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="amc-customer" className="mb-1 block text-sm font-medium text-ink">
            Customer <span className="text-red-600">*</span>
          </label>
          <select
            id="amc-customer"
            name="customerId"
            className={`${fieldClass} w-full ${errBorder(errors.customerId)}`}
            value={values.customerId}
            disabled={isRenew}
            onChange={(e) => updateField("customerId", e.target.value)}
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
          <label htmlFor="amc-start" className="mb-1 block text-sm font-medium text-ink">
            Start date <span className="text-red-600">*</span>
          </label>
          <input
            id="amc-start"
            name="startDate"
            type="date"
            className={`${fieldClass} w-full tabular-nums ${errBorder(errors.startDate)}`}
            value={values.startDate}
            onChange={(e) => updateField("startDate", e.target.value)}
            aria-invalid={Boolean(errors.startDate)}
          />
          {errors.startDate && <p className="mt-1 text-xs text-red-600">{errors.startDate}</p>}
        </div>

        <div>
          <label htmlFor="amc-end" className="mb-1 block text-sm font-medium text-ink">
            End date <span className="text-red-600">*</span>
          </label>
          <input
            id="amc-end"
            name="endDate"
            type="date"
            className={`${fieldClass} w-full tabular-nums ${errBorder(errors.endDate)}`}
            value={values.endDate}
            onChange={(e) => updateField("endDate", e.target.value)}
            aria-invalid={Boolean(errors.endDate)}
          />
          {errors.endDate && <p className="mt-1 text-xs text-red-600">{errors.endDate}</p>}
        </div>

        <div>
          <label htmlFor="amc-amount" className="mb-1 block text-sm font-medium text-ink">
            Contract amount (₹) <span className="text-red-600">*</span>
          </label>
          <input
            id="amc-amount"
            name="amount"
            type="number"
            min="0"
            step="0.01"
            className={`${fieldClass} w-full tabular-nums ${errBorder(errors.amount)}`}
            placeholder="0.00"
            value={values.amount}
            onChange={(e) => updateField("amount", e.target.value)}
            aria-invalid={Boolean(errors.amount)}
          />
          {errors.amount && <p className="mt-1 text-xs text-red-600">{errors.amount}</p>}
        </div>

        <div>
          <label htmlFor="amc-visits" className="mb-1 block text-sm font-medium text-ink">
            Visits included <span className="text-red-600">*</span>
          </label>
          <input
            id="amc-visits"
            name="visitsIncluded"
            type="number"
            min="0"
            max="365"
            step="1"
            className={`${fieldClass} w-full tabular-nums ${errBorder(errors.visitsIncluded)}`}
            placeholder="4"
            value={values.visitsIncluded}
            onChange={(e) => updateField("visitsIncluded", e.target.value)}
            aria-invalid={Boolean(errors.visitsIncluded)}
          />
          {errors.visitsIncluded && <p className="mt-1 text-xs text-red-600">{errors.visitsIncluded}</p>}
        </div>

        <div className="sm:col-span-2">
          <p className="mb-1.5 text-sm font-medium text-ink">
            Covered products <span className="text-red-600">*</span>{" "}
            <span className="text-xs font-normal text-slate-500">
              ({values.productIds.length} selected)
            </span>
          </p>
          <div
            className={`max-h-44 space-y-1.5 overflow-y-auto rounded-md border bg-slate-50 p-2.5 ${
              errors.productIds ? "border-red-500" : "border-slate-300"
            }`}
          >
            {products.map((p) => {
              const checked = values.productIds.includes(p.id);
              return (
                <label
                  key={p.id}
                  className={`flex items-center gap-2 rounded px-2 py-1 text-sm ${
                    isRenew ? "cursor-not-allowed opacity-75" : "cursor-pointer hover:bg-white"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={isRenew}
                    onChange={() => toggleProduct(p.id)}
                    className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"
                  />
                  <span className="font-mono text-xs text-slate-500">{p.id}</span>
                  <span className="text-ink">{p.name}</span>
                </label>
              );
            })}
          </div>
          {errors.productIds && <p className="mt-1 text-xs text-red-600">{errors.productIds}</p>}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="amc-notes" className="mb-1 block text-sm font-medium text-ink">
            Notes <span className="text-xs font-normal text-slate-500">(optional)</span>
          </label>
          <textarea
            id="amc-notes"
            name="notes"
            rows={3}
            maxLength={500}
            className={`${fieldClass} w-full ${errBorder(errors.notes)}`}
            placeholder="SLA details, visit schedule, parts coverage…"
            value={values.notes}
            onChange={(e) => updateField("notes", e.target.value)}
            aria-invalid={Boolean(errors.notes)}
          />
          {errors.notes && <p className="mt-1 text-xs text-red-600">{errors.notes}</p>}
        </div>

        {mode === "edit" && (
          <div className="sm:col-span-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={values.cancelled}
                onChange={(e) => updateField("cancelled", e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"
              />
              <span>Mark contract as <strong>Cancelled</strong></span>
            </label>
          </div>
        )}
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
