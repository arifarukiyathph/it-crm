import { useState, type FormEvent } from "react";
import { movementTypes, type InventoryItem, type MovementType, type StockMovementInput } from "../../types";
import { Modal, fieldClass } from "../ui";
import { StockStatusBadge } from "./StockBadges";
import {
  toStockMovementInput,
  validateMovement,
  validateMovementField,
  type StockMovementErrors,
  type StockMovementField,
  type StockMovementFormValues,
} from "./validation";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function StockMovementFormModal({
  items,
  defaultProductId,
  defaultType = "Stock in",
  lockProduct = false,
  onSave,
  onClose,
}: {
  items: InventoryItem[];
  defaultProductId?: string;
  defaultType?: MovementType;
  lockProduct?: boolean;
  onSave: (input: StockMovementInput) => Promise<void>;
  onClose: () => void;
}) {
  const [values, setValues] = useState<StockMovementFormValues>(() => ({
    productId: defaultProductId ?? items[0]?.productId ?? "",
    type: defaultType,
    quantity: "",
    date: todayIso(),
    reason: "",
  }));
  const [errors, setErrors] = useState<StockMovementErrors>({});
  const [touched, setTouched] = useState<Partial<Record<StockMovementField, boolean>>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedItem = items.find((i) => i.productId === values.productId);
  const availableStock = selectedItem?.currentStock;

  const updateField = <K extends StockMovementField>(field: K, rawValue: StockMovementFormValues[K]) => {
    const nextValues = { ...values, [field]: rawValue };
    const nextItem = items.find((i) => i.productId === nextValues.productId);
    const nextStock = nextItem?.currentStock;
    setValues(nextValues);
    setFormError("");

    if (touched[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: validateMovementField(field, nextValues, nextStock) || undefined,
      }));
    }

    if ((field === "type" || field === "productId") && (touched.quantity || errors.quantity)) {
      setErrors((prev) => ({
        ...prev,
        quantity: validateMovementField("quantity", nextValues, nextStock) || undefined,
      }));
    }
  };

  const handleBlur = (field: StockMovementField) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({
      ...prev,
      [field]: validateMovementField(field, values, availableStock) || undefined,
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    const validationErrors = validateMovement(values, availableStock);
    setErrors(validationErrors);
    setTouched({
      productId: true,
      type: true,
      date: true,
      quantity: true,
      reason: true,
    });

    const firstInvalidField = Object.keys(validationErrors)[0] as StockMovementField | undefined;
    if (firstInvalidField) {
      const el = e.currentTarget.elements.namedItem(firstInvalidField) as HTMLElement | null;
      el?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await onSave(toStockMovementInput(values));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not record stock movement.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (field: StockMovementField) =>
    `${fieldClass} w-full ${errors[field] ? "border-red-500 focus:border-red-500 focus:ring-red-200" : ""}`;

  const parsedQty = /^\d+$/.test(values.quantity.trim()) ? Number(values.quantity.trim()) : null;
  const projectedStock =
    selectedItem && parsedQty !== null && parsedQty > 0
      ? values.type === "Stock in"
        ? selectedItem.currentStock + parsedQty
        : selectedItem.currentStock - parsedQty
      : null;

  const title =
    values.type === "Stock in" ? "Record stock in" : "Record stock out";

  return (
    <Modal title={title} size="lg" hideFooter onClose={onClose}>
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {formError}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="mov-product" className="mb-1 block text-sm font-medium text-ink">
              Product <span className="text-red-600">*</span>
            </label>
            <select
              id="mov-product"
              name="productId"
              className={inputClass("productId")}
              value={values.productId}
              disabled={lockProduct}
              onChange={(e) => updateField("productId", e.target.value)}
              onBlur={() => handleBlur("productId")}
              aria-invalid={Boolean(errors.productId)}
              aria-describedby={errors.productId ? "err-productId" : undefined}
            >
              <option value="">Select a product…</option>
              {items.map((item) => (
                <option key={item.productId} value={item.productId}>
                  {item.productId} — {item.productName} (Stock: {item.currentStock})
                </option>
              ))}
            </select>
            {errors.productId && <p id="err-productId" className="mt-1 text-xs text-red-600">{errors.productId}</p>}
          </div>

          {selectedItem && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm sm:col-span-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-slate-600">Current stock:</span>
                <span className="font-semibold tabular-nums text-ink">{selectedItem.currentStock}</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-600">Reorder level:</span>
                <span className="font-medium tabular-nums text-ink">{selectedItem.reorderLevel}</span>
              </div>
              <StockStatusBadge status={selectedItem.stockStatus} />
            </div>
          )}

          <div>
            <label htmlFor="mov-type" className="mb-1 block text-sm font-medium text-ink">
              Movement type <span className="text-red-600">*</span>
            </label>
            <select
              id="mov-type"
              name="type"
              className={inputClass("type")}
              value={values.type}
              onChange={(e) => updateField("type", e.target.value as MovementType)}
              onBlur={() => handleBlur("type")}
              aria-invalid={Boolean(errors.type)}
            >
              {movementTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="mov-date" className="mb-1 block text-sm font-medium text-ink">
              Date <span className="text-red-600">*</span>
            </label>
            <input
              id="mov-date"
              name="date"
              type="date"
              className={`${inputClass("date")} tabular-nums`}
              value={values.date}
              onChange={(e) => updateField("date", e.target.value)}
              onBlur={() => handleBlur("date")}
              aria-invalid={Boolean(errors.date)}
              aria-describedby={errors.date ? "err-date" : undefined}
            />
            {errors.date && <p id="err-date" className="mt-1 text-xs text-red-600">{errors.date}</p>}
          </div>

          <div>
            <label htmlFor="mov-quantity" className="mb-1 block text-sm font-medium text-ink">
              Quantity <span className="text-red-600">*</span>
            </label>
            <input
              id="mov-quantity"
              name="quantity"
              type="number"
              min="1"
              step="1"
              className={`${inputClass("quantity")} tabular-nums`}
              placeholder="e.g., 5"
              value={values.quantity}
              onChange={(e) => updateField("quantity", e.target.value)}
              onBlur={() => handleBlur("quantity")}
              aria-invalid={Boolean(errors.quantity)}
              aria-describedby={errors.quantity ? "err-quantity" : "help-quantity"}
            />
            {errors.quantity ? (
              <p id="err-quantity" className="mt-1 text-xs text-red-600">{errors.quantity}</p>
            ) : projectedStock !== null ? (
              <p id="help-quantity" className={`mt-1 text-xs ${projectedStock < 0 ? "text-red-600" : "text-slate-500"}`}>
                Stock after movement: <span className="font-semibold tabular-nums">{projectedStock}</span>
              </p>
            ) : (
              <p id="help-quantity" className="mt-1 text-xs text-slate-500">Enter a whole number of units.</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="mov-reason" className="mb-1 block text-sm font-medium text-ink">
              Reason <span className="text-red-600">*</span>
            </label>
            <input
              id="mov-reason"
              name="reason"
              type="text"
              maxLength={200}
              className={inputClass("reason")}
              placeholder={
                values.type === "Stock in"
                  ? "e.g., Supplier delivery PO-2041"
                  : "e.g., Customer installation dispatch"
              }
              value={values.reason}
              onChange={(e) => updateField("reason", e.target.value)}
              onBlur={() => handleBlur("reason")}
              aria-invalid={Boolean(errors.reason)}
              aria-describedby={errors.reason ? "err-reason" : undefined}
            />
            {errors.reason && <p id="err-reason" className="mt-1 text-xs text-red-600">{errors.reason}</p>}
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
            disabled={submitting}
          >
            {submitting ? "Saving…" : title}
          </button>
        </div>
      </form>
    </Modal>
  );
}
