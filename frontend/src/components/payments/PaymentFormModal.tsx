import { useState, type FormEvent } from "react";
import {
  paymentMethods,
  type InvoicePaymentSummary,
  type PaymentInput,
  type PaymentMethod,
} from "../../types";
import { Modal, fieldClass } from "../ui";
import { PaymentStatusBadge } from "./PaymentBadges";
import {
  toPaymentInput,
  validatePaymentField,
  validatePaymentForm,
  type PaymentField,
  type PaymentFormErrors,
  type PaymentFormValues,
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

export default function PaymentFormModal({
  invoiceBalances,
  defaultInvoiceId,
  lockInvoice = false,
  onSave,
  onClose,
}: {
  invoiceBalances: InvoicePaymentSummary[];
  defaultInvoiceId?: string;
  lockInvoice?: boolean;
  onSave: (input: PaymentInput) => Promise<void>;
  onClose: () => void;
}) {
  const unpaidOptions = invoiceBalances.filter((inv) => inv.balanceAmount > 0);
  const [values, setValues] = useState<PaymentFormValues>(() => ({
    invoiceId: defaultInvoiceId ?? unpaidOptions[0]?.invoiceId ?? "",
    date: todayIso(),
    amount: "",
    method: "UPI",
    referenceNote: "",
  }));
  const [errors, setErrors] = useState<PaymentFormErrors>({});
  const [touched, setTouched] = useState<Partial<Record<PaymentField, boolean>>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedInvoice = invoiceBalances.find((inv) => inv.invoiceId === values.invoiceId);
  const availableBalance = selectedInvoice?.balanceAmount;

  const updateField = <K extends PaymentField>(field: K, rawValue: PaymentFormValues[K]) => {
    const nextValues = { ...values, [field]: rawValue };
    const nextInvoice = invoiceBalances.find((inv) => inv.invoiceId === nextValues.invoiceId);
    const nextBalance = nextInvoice?.balanceAmount;
    setValues(nextValues);
    setFormError("");

    if (touched[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: validatePaymentField(field, nextValues, nextBalance) || undefined,
      }));
    }

    if (field === "invoiceId" && (touched.amount || errors.amount)) {
      setErrors((prev) => ({
        ...prev,
        amount: validatePaymentField("amount", nextValues, nextBalance) || undefined,
      }));
    }
  };

  const handleBlur = (field: PaymentField) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({
      ...prev,
      [field]: validatePaymentField(field, values, availableBalance) || undefined,
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    const validationErrors = validatePaymentForm(values, availableBalance);
    setErrors(validationErrors);
    setTouched({
      invoiceId: true,
      date: true,
      amount: true,
      method: true,
      referenceNote: true,
    });

    const firstInvalidField = Object.keys(validationErrors)[0] as PaymentField | undefined;
    if (firstInvalidField) {
      const el = e.currentTarget.elements.namedItem(firstInvalidField) as HTMLElement | null;
      el?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await onSave(toPaymentInput(values));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not record payment.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (field: PaymentField) =>
    `${fieldClass} w-full ${errors[field] ? "border-red-500 focus:border-red-500 focus:ring-red-200" : ""}`;

  const parsedAmount = values.amount.trim() !== "" ? Number(values.amount) : NaN;
  const projectedBalance =
    selectedInvoice && Number.isFinite(parsedAmount) && parsedAmount > 0
      ? round2(selectedInvoice.balanceAmount - parsedAmount)
      : null;

  return (
    <Modal title="Record payment" size="lg" hideFooter onClose={onClose}>
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {formError}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="pay-invoice" className="mb-1 block text-sm font-medium text-ink">
              Invoice <span className="text-red-600">*</span>
            </label>
            <select
              id="pay-invoice"
              name="invoiceId"
              className={inputClass("invoiceId")}
              value={values.invoiceId}
              disabled={lockInvoice}
              onChange={(e) => updateField("invoiceId", e.target.value)}
              onBlur={() => handleBlur("invoiceId")}
              aria-invalid={Boolean(errors.invoiceId)}
            >
              <option value="">Select an invoice…</option>
              {unpaidOptions.map((inv) => (
                <option key={inv.invoiceId} value={inv.invoiceId}>
                  {inv.invoiceId} — {inv.customerName} (Balance: {inr(inv.balanceAmount)})
                </option>
              ))}
            </select>
            {errors.invoiceId && <p className="mt-1 text-xs text-red-600">{errors.invoiceId}</p>}
          </div>

          {selectedInvoice && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm sm:col-span-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-slate-600">
                  Total: <strong className="tabular-nums text-ink">{inr(selectedInvoice.invoiceTotal)}</strong>
                </span>
                <span className="text-slate-600">
                  Paid: <strong className="tabular-nums text-emerald-700">{inr(selectedInvoice.paidAmount)}</strong>
                </span>
                <span className="text-slate-600">
                  Balance: <strong className="tabular-nums text-ink">{inr(selectedInvoice.balanceAmount)}</strong>
                </span>
              </div>
              <PaymentStatusBadge status={selectedInvoice.paymentStatus} />
            </div>
          )}

          <div>
            <label htmlFor="pay-date" className="mb-1 block text-sm font-medium text-ink">
              Payment date <span className="text-red-600">*</span>
            </label>
            <input
              id="pay-date"
              name="date"
              type="date"
              className={`${inputClass("date")} tabular-nums`}
              value={values.date}
              onChange={(e) => updateField("date", e.target.value)}
              onBlur={() => handleBlur("date")}
              aria-invalid={Boolean(errors.date)}
            />
            {errors.date && <p className="mt-1 text-xs text-red-600">{errors.date}</p>}
          </div>

          <div>
            <label htmlFor="pay-method" className="mb-1 block text-sm font-medium text-ink">
              Payment method <span className="text-red-600">*</span>
            </label>
            <select
              id="pay-method"
              name="method"
              className={inputClass("method")}
              value={values.method}
              onChange={(e) => updateField("method", e.target.value as PaymentMethod)}
              onBlur={() => handleBlur("method")}
              aria-invalid={Boolean(errors.method)}
            >
              {paymentMethods.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            {errors.method && <p className="mt-1 text-xs text-red-600">{errors.method}</p>}
          </div>

          <div className="sm:col-span-2">
            <div className="mb-1 flex items-center justify-between gap-2">
              <label htmlFor="pay-amount" className="block text-sm font-medium text-ink">
                Amount (₹) <span className="text-red-600">*</span>
              </label>
              {selectedInvoice && selectedInvoice.balanceAmount > 0 && (
                <button
                  type="button"
                  className="text-xs font-medium text-brand hover:underline"
                  onClick={() => updateField("amount", selectedInvoice.balanceAmount.toFixed(2))}
                >
                  Pay full balance ({inr(selectedInvoice.balanceAmount)})
                </button>
              )}
            </div>
            <input
              id="pay-amount"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              className={`${inputClass("amount")} tabular-nums`}
              placeholder="0.00"
              value={values.amount}
              onChange={(e) => updateField("amount", e.target.value)}
              onBlur={() => handleBlur("amount")}
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? "err-amount" : "help-amount"}
            />
            {errors.amount ? (
              <p id="err-amount" className="mt-1 text-xs text-red-600">{errors.amount}</p>
            ) : projectedBalance !== null ? (
              <p id="help-amount" className={`mt-1 text-xs ${projectedBalance < -0.005 ? "text-red-600" : "text-slate-500"}`}>
                Balance after payment:{" "}
                <strong className="tabular-nums">
                  {inr(Math.max(0, projectedBalance))}
                </strong>
                {projectedBalance <= 0.005 && projectedBalance >= -0.005 ? " (Paid in full)" : ""}
              </p>
            ) : (
              <p id="help-amount" className="mt-1 text-xs text-slate-500">Part payments allowed up to the remaining balance.</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="pay-reference" className="mb-1 block text-sm font-medium text-ink">
              Reference note <span className="text-red-600">*</span>
            </label>
            <input
              id="pay-reference"
              name="referenceNote"
              type="text"
              maxLength={200}
              className={inputClass("referenceNote")}
              placeholder="e.g., UTR 43219876, NEFT ref, receipt #14"
              value={values.referenceNote}
              onChange={(e) => updateField("referenceNote", e.target.value)}
              onBlur={() => handleBlur("referenceNote")}
              aria-invalid={Boolean(errors.referenceNote)}
            />
            {errors.referenceNote && <p className="mt-1 text-xs text-red-600">{errors.referenceNote}</p>}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-slate-50 disabled:opacity-60"
            disabled={submitting}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90 disabled:opacity-60"
            disabled={submitting || !unpaidOptions.length}
          >
            {submitting ? "Saving…" : "Record payment"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
