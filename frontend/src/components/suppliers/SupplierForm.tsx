import { useState, type FormEvent } from "react";
import { supplierStatuses, type SupplierInput } from "../../types";
import { fieldClass } from "../ui";
import {
  validateSupplier,
  validateSupplierField,
  type SupplierField,
  type SupplierValidationErrors,
} from "./validation";

const emptySupplier: SupplierInput = {
  companyName: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  gstNumber: "",
  status: "Active",
};

interface SupplierFormProps {
  initialValues?: SupplierInput;
  submitLabel: string;
  onSubmit: (values: SupplierInput) => Promise<void>;
  onCancel: () => void;
}

export default function SupplierForm({
  initialValues,
  submitLabel,
  onSubmit,
  onCancel,
}: SupplierFormProps) {
  const [values, setValues] = useState<SupplierInput>(() => initialValues ?? { ...emptySupplier });
  const [errors, setErrors] = useState<SupplierValidationErrors>({});
  const [touched, setTouched] = useState<Partial<Record<SupplierField, boolean>>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const updateField = <K extends SupplierField>(field: K, rawValue: SupplierInput[K]) => {
    const nextValue = field === "gstNumber" ? (String(rawValue).toUpperCase() as SupplierInput[K]) : rawValue;
    const nextValues = { ...values, [field]: nextValue };
    setValues(nextValues);
    setFormError("");

    if (touched[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: validateSupplierField(field, nextValues) || undefined,
      }));
    }
  };

  const handleBlur = (field: SupplierField) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({
      ...prev,
      [field]: validateSupplierField(field, values) || undefined,
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    const validationErrors = validateSupplier(values);
    setErrors(validationErrors);
    setTouched({
      companyName: true,
      contactPerson: true,
      phone: true,
      email: true,
      address: true,
      gstNumber: true,
      status: true,
    });

    const firstInvalidField = Object.keys(validationErrors)[0] as SupplierField | undefined;
    if (firstInvalidField) {
      const el = e.currentTarget.elements.namedItem(firstInvalidField) as HTMLElement | null;
      el?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save supplier. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (field: SupplierField) =>
    `${fieldClass} w-full ${errors[field] ? "border-red-500 focus:border-red-500 focus:ring-red-200" : ""}`;

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="supplier-company" className="mb-1 block text-sm font-medium text-ink">
            Company name <span className="text-red-600">*</span>
          </label>
          <input
            id="supplier-company"
            name="companyName"
            type="text"
            className={inputClass("companyName")}
            placeholder="e.g., Ingram Tech Distribution Pvt. Ltd."
            value={values.companyName}
            onChange={(e) => updateField("companyName", e.target.value)}
            onBlur={() => handleBlur("companyName")}
            aria-invalid={Boolean(errors.companyName)}
            aria-describedby={errors.companyName ? "err-companyName" : undefined}
          />
          {errors.companyName && <p id="err-companyName" className="mt-1 text-xs text-red-600">{errors.companyName}</p>}
        </div>

        <div>
          <label htmlFor="supplier-contact" className="mb-1 block text-sm font-medium text-ink">
            Contact person <span className="text-red-600">*</span>
          </label>
          <input
            id="supplier-contact"
            name="contactPerson"
            type="text"
            className={inputClass("contactPerson")}
            placeholder="e.g., Sandeep Mehta"
            value={values.contactPerson}
            onChange={(e) => updateField("contactPerson", e.target.value)}
            onBlur={() => handleBlur("contactPerson")}
            aria-invalid={Boolean(errors.contactPerson)}
            aria-describedby={errors.contactPerson ? "err-contactPerson" : undefined}
          />
          {errors.contactPerson && <p id="err-contactPerson" className="mt-1 text-xs text-red-600">{errors.contactPerson}</p>}
        </div>

        <div>
          <label htmlFor="supplier-phone" className="mb-1 block text-sm font-medium text-ink">
            Phone <span className="text-red-600">*</span>
          </label>
          <input
            id="supplier-phone"
            name="phone"
            type="tel"
            className={`${inputClass("phone")} tabular-nums`}
            placeholder="+91 98204 11220"
            value={values.phone}
            onChange={(e) => updateField("phone", e.target.value)}
            onBlur={() => handleBlur("phone")}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "err-phone" : undefined}
          />
          {errors.phone && <p id="err-phone" className="mt-1 text-xs text-red-600">{errors.phone}</p>}
        </div>

        <div>
          <label htmlFor="supplier-email" className="mb-1 block text-sm font-medium text-ink">
            Email <span className="text-red-600">*</span>
          </label>
          <input
            id="supplier-email"
            name="email"
            type="email"
            className={inputClass("email")}
            placeholder="orders@supplier.in"
            value={values.email}
            onChange={(e) => updateField("email", e.target.value)}
            onBlur={() => handleBlur("email")}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "err-email" : undefined}
          />
          {errors.email && <p id="err-email" className="mt-1 text-xs text-red-600">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="supplier-status" className="mb-1 block text-sm font-medium text-ink">
            Status <span className="text-red-600">*</span>
          </label>
          <select
            id="supplier-status"
            name="status"
            className={inputClass("status")}
            value={values.status}
            onChange={(e) => updateField("status", e.target.value as SupplierInput["status"])}
            onBlur={() => handleBlur("status")}
            aria-invalid={Boolean(errors.status)}
          >
            {supplierStatuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="supplier-gst" className="mb-1 block text-sm font-medium text-ink">
            GST number <span className="text-xs font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id="supplier-gst"
            name="gstNumber"
            type="text"
            maxLength={15}
            className={`${inputClass("gstNumber")} font-mono uppercase`}
            placeholder="27AAACI4567D1Z2"
            value={values.gstNumber}
            onChange={(e) => updateField("gstNumber", e.target.value)}
            onBlur={() => handleBlur("gstNumber")}
            aria-invalid={Boolean(errors.gstNumber)}
            aria-describedby={errors.gstNumber ? "err-gstNumber" : "help-gstNumber"}
          />
          {errors.gstNumber ? (
            <p id="err-gstNumber" className="mt-1 text-xs text-red-600">{errors.gstNumber}</p>
          ) : (
            <p id="help-gstNumber" className="mt-1 text-xs text-slate-500">15-character GSTIN; leave blank if unregistered.</p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="supplier-address" className="mb-1 block text-sm font-medium text-ink">
            Address <span className="text-red-600">*</span>
          </label>
          <textarea
            id="supplier-address"
            name="address"
            rows={3}
            className={inputClass("address")}
            placeholder="Street, area, city, state, PIN code"
            value={values.address}
            onChange={(e) => updateField("address", e.target.value)}
            onBlur={() => handleBlur("address")}
            aria-invalid={Boolean(errors.address)}
            aria-describedby={errors.address ? "err-address" : undefined}
          />
          {errors.address && <p id="err-address" className="mt-1 text-xs text-red-600">{errors.address}</p>}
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
