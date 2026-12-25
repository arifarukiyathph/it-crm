import { useState, type FormEvent } from "react";
import {
  gstPercentages,
  productCategories,
  productStatuses,
  type ProductInput,
} from "../../types";
import { fieldClass } from "../ui";
import {
  toProductInput,
  validateProduct,
  validateProductField,
  type ProductField,
  type ProductFormValues,
  type ProductValidationErrors,
} from "./validation";

const emptyValues: ProductFormValues = {
  name: "",
  code: "",
  category: productCategories[0],
  brand: "",
  purchasePrice: "",
  sellingPrice: "",
  gstPercent: "18",
  warrantyMonths: "12",
  status: "Active",
};

interface ProductFormProps {
  initialValues?: ProductFormValues;
  submitLabel: string;
  onSubmit: (values: ProductInput) => Promise<void>;
  onCancel: () => void;
}

export default function ProductForm({
  initialValues,
  submitLabel,
  onSubmit,
  onCancel,
}: ProductFormProps) {
  const [values, setValues] = useState<ProductFormValues>(() => initialValues ?? { ...emptyValues });
  const [errors, setErrors] = useState<ProductValidationErrors>({});
  const [touched, setTouched] = useState<Partial<Record<ProductField, boolean>>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const updateField = <K extends ProductField>(field: K, rawValue: ProductFormValues[K]) => {
    const nextValue = field === "code" ? (rawValue.toUpperCase() as ProductFormValues[K]) : rawValue;
    const nextValues = { ...values, [field]: nextValue };
    setValues(nextValues);
    setFormError("");

    if (touched[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: validateProductField(field, nextValues) || undefined,
      }));
    }
  };

  const handleBlur = (field: ProductField) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({
      ...prev,
      [field]: validateProductField(field, values) || undefined,
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    const validationErrors = validateProduct(values);
    setErrors(validationErrors);
    setTouched({
      name: true,
      code: true,
      category: true,
      brand: true,
      purchasePrice: true,
      sellingPrice: true,
      gstPercent: true,
      warrantyMonths: true,
      status: true,
    });

    const firstInvalidField = Object.keys(validationErrors)[0] as ProductField | undefined;
    if (firstInvalidField) {
      const el = e.currentTarget.elements.namedItem(firstInvalidField) as HTMLElement | null;
      el?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(toProductInput(values));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save product. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (field: ProductField) =>
    `${fieldClass} w-full ${errors[field] ? "border-red-500 focus:border-red-500 focus:ring-red-200" : ""}`;

  const purchaseNum = Number(values.purchasePrice);
  const sellingNum = Number(values.sellingPrice);
  const belowCost =
    values.purchasePrice.trim() !== "" &&
    values.sellingPrice.trim() !== "" &&
    Number.isFinite(purchaseNum) &&
    Number.isFinite(sellingNum) &&
    sellingNum < purchaseNum;

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="product-name" className="mb-1 block text-sm font-medium text-ink">
            Product name <span className="text-red-600">*</span>
          </label>
          <input
            id="product-name"
            name="name"
            type="text"
            className={inputClass("name")}
            placeholder="e.g., Dell Latitude 5440 Laptop"
            value={values.name}
            onChange={(e) => updateField("name", e.target.value)}
            onBlur={() => handleBlur("name")}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "err-name" : undefined}
          />
          {errors.name && <p id="err-name" className="mt-1 text-xs text-red-600">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="product-code" className="mb-1 block text-sm font-medium text-ink">
            Product code (SKU) <span className="text-red-600">*</span>
          </label>
          <input
            id="product-code"
            name="code"
            type="text"
            maxLength={40}
            className={`${inputClass("code")} font-mono uppercase`}
            placeholder="e.g., DEL-LAT-5440"
            value={values.code}
            onChange={(e) => updateField("code", e.target.value)}
            onBlur={() => handleBlur("code")}
            aria-invalid={Boolean(errors.code)}
            aria-describedby={errors.code ? "err-code" : undefined}
          />
          {errors.code && <p id="err-code" className="mt-1 text-xs text-red-600">{errors.code}</p>}
        </div>

        <div>
          <label htmlFor="product-brand" className="mb-1 block text-sm font-medium text-ink">
            Brand <span className="text-red-600">*</span>
          </label>
          <input
            id="product-brand"
            name="brand"
            type="text"
            className={inputClass("brand")}
            placeholder="e.g., Dell, HP, Cisco"
            value={values.brand}
            onChange={(e) => updateField("brand", e.target.value)}
            onBlur={() => handleBlur("brand")}
            aria-invalid={Boolean(errors.brand)}
            aria-describedby={errors.brand ? "err-brand" : undefined}
          />
          {errors.brand && <p id="err-brand" className="mt-1 text-xs text-red-600">{errors.brand}</p>}
        </div>

        <div>
          <label htmlFor="product-category" className="mb-1 block text-sm font-medium text-ink">
            Category <span className="text-red-600">*</span>
          </label>
          <select
            id="product-category"
            name="category"
            className={inputClass("category")}
            value={values.category}
            onChange={(e) => updateField("category", e.target.value as ProductFormValues["category"])}
            onBlur={() => handleBlur("category")}
            aria-invalid={Boolean(errors.category)}
            aria-describedby={errors.category ? "err-category" : undefined}
          >
            {productCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          {errors.category && <p id="err-category" className="mt-1 text-xs text-red-600">{errors.category}</p>}
        </div>

        <div>
          <label htmlFor="product-status" className="mb-1 block text-sm font-medium text-ink">
            Status <span className="text-red-600">*</span>
          </label>
          <select
            id="product-status"
            name="status"
            className={inputClass("status")}
            value={values.status}
            onChange={(e) => updateField("status", e.target.value as ProductFormValues["status"])}
            onBlur={() => handleBlur("status")}
            aria-invalid={Boolean(errors.status)}
          >
            {productStatuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="product-purchase-price" className="mb-1 block text-sm font-medium text-ink">
            Purchase price (₹) <span className="text-red-600">*</span>
          </label>
          <input
            id="product-purchase-price"
            name="purchasePrice"
            type="number"
            min="0"
            step="0.01"
            className={`${inputClass("purchasePrice")} tabular-nums`}
            placeholder="0.00"
            value={values.purchasePrice}
            onChange={(e) => updateField("purchasePrice", e.target.value)}
            onBlur={() => handleBlur("purchasePrice")}
            aria-invalid={Boolean(errors.purchasePrice)}
            aria-describedby={errors.purchasePrice ? "err-purchasePrice" : undefined}
          />
          {errors.purchasePrice && <p id="err-purchasePrice" className="mt-1 text-xs text-red-600">{errors.purchasePrice}</p>}
        </div>

        <div>
          <label htmlFor="product-selling-price" className="mb-1 block text-sm font-medium text-ink">
            Selling price (₹) <span className="text-red-600">*</span>
          </label>
          <input
            id="product-selling-price"
            name="sellingPrice"
            type="number"
            min="0"
            step="0.01"
            className={`${inputClass("sellingPrice")} tabular-nums`}
            placeholder="0.00"
            value={values.sellingPrice}
            onChange={(e) => updateField("sellingPrice", e.target.value)}
            onBlur={() => handleBlur("sellingPrice")}
            aria-invalid={Boolean(errors.sellingPrice)}
            aria-describedby={errors.sellingPrice ? "err-sellingPrice" : undefined}
          />
          {errors.sellingPrice ? (
            <p id="err-sellingPrice" className="mt-1 text-xs text-red-600">{errors.sellingPrice}</p>
          ) : belowCost ? (
            <p className="mt-1 text-xs text-amber-700">Note: selling price is lower than purchase price.</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="product-gst" className="mb-1 block text-sm font-medium text-ink">
            GST percentage <span className="text-red-600">*</span>
          </label>
          <select
            id="product-gst"
            name="gstPercent"
            className={`${inputClass("gstPercent")} tabular-nums`}
            value={values.gstPercent}
            onChange={(e) => updateField("gstPercent", e.target.value)}
            onBlur={() => handleBlur("gstPercent")}
            aria-invalid={Boolean(errors.gstPercent)}
            aria-describedby={errors.gstPercent ? "err-gstPercent" : undefined}
          >
            {gstPercentages.map((g) => (
              <option key={g} value={String(g)}>{g}%</option>
            ))}
          </select>
          {errors.gstPercent && <p id="err-gstPercent" className="mt-1 text-xs text-red-600">{errors.gstPercent}</p>}
        </div>

        <div>
          <label htmlFor="product-warranty" className="mb-1 block text-sm font-medium text-ink">
            Warranty period (months) <span className="text-red-600">*</span>
          </label>
          <input
            id="product-warranty"
            name="warrantyMonths"
            type="number"
            min="0"
            max="120"
            step="1"
            className={`${inputClass("warrantyMonths")} tabular-nums`}
            placeholder="12"
            value={values.warrantyMonths}
            onChange={(e) => updateField("warrantyMonths", e.target.value)}
            onBlur={() => handleBlur("warrantyMonths")}
            aria-invalid={Boolean(errors.warrantyMonths)}
            aria-describedby={errors.warrantyMonths ? "err-warrantyMonths" : "help-warrantyMonths"}
          />
          {errors.warrantyMonths ? (
            <p id="err-warrantyMonths" className="mt-1 text-xs text-red-600">{errors.warrantyMonths}</p>
          ) : (
            <p id="help-warrantyMonths" className="mt-1 text-xs text-slate-500">Enter 0 for no warranty (e.g., 12 = 1 yr, 36 = 3 yrs).</p>
          )}
        </div>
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
