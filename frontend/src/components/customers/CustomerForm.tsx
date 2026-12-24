import { useState, type FormEvent } from "react";
import { customerStatuses, customerTypes, type CustomerInput } from "../../types";
import { fieldClass } from "../ui";
import {
  validateCustomer,
  validateCustomerField,
  type CustomerField,
  type CustomerValidationErrors,
} from "./validation";

const emptyCustomer: CustomerInput = {
  name: "",
  type: "SMB",
  companyName: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  gstNumber: "",
  status: "Active",
};

interface CustomerFormProps {
  initialValues?: CustomerInput;
  submitLabel: string;
  onSubmit: (values: CustomerInput) => Promise<void>;
  onCancel: () => void;
}

export default function CustomerForm({
  initialValues,
  submitLabel,
  onSubmit,
  onCancel,
}: CustomerFormProps) {
  const [values, setValues] = useState<CustomerInput>(() => initialValues ?? { ...emptyCustomer });
  const [errors, setErrors] = useState<CustomerValidationErrors>({});
  const [touched, setTouched] = useState<Partial<Record<CustomerField, boolean>>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const updateField = <K extends CustomerField>(field: K, rawValue: CustomerInput[K]) => {
    const nextValue = field === "gstNumber" ? (String(rawValue).toUpperCase() as CustomerInput[K]) : rawValue;
    const nextValues = { ...values, [field]: nextValue };
    setValues(nextValues);
    setFormError("");

    if (touched[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: validateCustomerField(field, nextValues) || undefined,
      }));
    }

    // Re-evaluate companyName requirement when customer type switches to/from Individual.
    if (field === "type" && (touched.companyName || errors.companyName)) {
      setErrors((prev) => ({
        ...prev,
        companyName: validateCustomerField("companyName", nextValues) || undefined,
      }));
    }
  };

  const handleBlur = (field: CustomerField) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({
      ...prev,
      [field]: validateCustomerField(field, values) || undefined,
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    const validationErrors = validateCustomer(values);
    setErrors(validationErrors);
    setTouched({
      name: true,
      type: true,
      companyName: true,
      contactPerson: true,
      phone: true,
      email: true,
      address: true,
      gstNumber: true,
      status: true,
    });

    const firstInvalidField = Object.keys(validationErrors)[0] as CustomerField | undefined;
    if (firstInvalidField) {
      const el = e.currentTarget.elements.namedItem(firstInvalidField) as HTMLElement | null;
      el?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save customer. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (field: CustomerField) =>
    `${fieldClass} w-full ${errors[field] ? "border-red-500 focus:border-red-500 focus:ring-red-200" : ""}`;

  const companyRequired = values.type !== "Individual";

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="customer-name" className="mb-1 block text-sm font-medium text-ink">
            Customer name <span className="text-red-600">*</span>
          </label>
          <input
            id="customer-name"
            name="name"
            type="text"
            className={inputClass("name")}
            placeholder="e.g., Apex Systems"
            value={values.name}
            onChange={(e) => updateField("name", e.target.value)}
            onBlur={() => handleBlur("name")}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "err-name" : undefined}
          />
          {errors.name && <p id="err-name" className="mt-1 text-xs text-red-600">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="customer-type" className="mb-1 block text-sm font-medium text-ink">
            Customer type <span className="text-red-600">*</span>
          </label>
          <select
            id="customer-type"
            name="type"
            className={inputClass("type")}
            value={values.type}
            onChange={(e) => updateField("type", e.target.value as CustomerInput["type"])}
            onBlur={() => handleBlur("type")}
            aria-invalid={Boolean(errors.type)}
            aria-describedby={errors.type ? "err-type" : undefined}
          >
            {customerTypes.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          {errors.type && <p id="err-type" className="mt-1 text-xs text-red-600">{errors.type}</p>}
        </div>

        <div>
          <label htmlFor="customer-company" className="mb-1 block text-sm font-medium text-ink">
            Company name {companyRequired ? <span className="text-red-600">*</span> : <span className="text-xs font-normal text-slate-500">(optional)</span>}
          </label>
          <input
            id="customer-company"
            name="companyName"
            type="text"
            className={inputClass("companyName")}
            placeholder="e.g., Apex Systems Pvt. Ltd."
            value={values.companyName}
            onChange={(e) => updateField("companyName", e.target.value)}
            onBlur={() => handleBlur("companyName")}
            aria-invalid={Boolean(errors.companyName)}
            aria-describedby={errors.companyName ? "err-companyName" : undefined}
          />
          {errors.companyName && <p id="err-companyName" className="mt-1 text-xs text-red-600">{errors.companyName}</p>}
        </div>

        <div>
          <label htmlFor="customer-contact" className="mb-1 block text-sm font-medium text-ink">
            Contact person <span className="text-red-600">*</span>
          </label>
          <input
            id="customer-contact"
            name="contactPerson"
            type="text"
            className={inputClass("contactPerson")}
            placeholder="e.g., Rajesh Kulkarni"
            value={values.contactPerson}
            onChange={(e) => updateField("contactPerson", e.target.value)}
            onBlur={() => handleBlur("contactPerson")}
            aria-invalid={Boolean(errors.contactPerson)}
            aria-describedby={errors.contactPerson ? "err-contactPerson" : undefined}
          />
          {errors.contactPerson && <p id="err-contactPerson" className="mt-1 text-xs text-red-600">{errors.contactPerson}</p>}
        </div>

        <div>
          <label htmlFor="customer-phone" className="mb-1 block text-sm font-medium text-ink">
            Phone <span className="text-red-600">*</span>
          </label>
          <input
            id="customer-phone"
            name="phone"
            type="tel"
            className={`${inputClass("phone")} tabular-nums`}
            placeholder="+91 98201 44510"
            value={values.phone}
            onChange={(e) => updateField("phone", e.target.value)}
            onBlur={() => handleBlur("phone")}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "err-phone" : undefined}
          />
          {errors.phone && <p id="err-phone" className="mt-1 text-xs text-red-600">{errors.phone}</p>}
        </div>

        <div>
          <label htmlFor="customer-email" className="mb-1 block text-sm font-medium text-ink">
            Email <span className="text-red-600">*</span>
          </label>
          <input
            id="customer-email"
            name="email"
            type="email"
            className={inputClass("email")}
            placeholder="name@company.in"
            value={values.email}
            onChange={(e) => updateField("email", e.target.value)}
            onBlur={() => handleBlur("email")}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "err-email" : undefined}
          />
          {errors.email && <p id="err-email" className="mt-1 text-xs text-red-600">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="customer-gst" className="mb-1 block text-sm font-medium text-ink">
            GST number <span className="text-xs font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id="customer-gst"
            name="gstNumber"
            type="text"
            maxLength={15}
            className={`${inputClass("gstNumber")} font-mono uppercase`}
            placeholder="27AABCA1234F1Z5"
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

        <div>
          <label htmlFor="customer-status" className="mb-1 block text-sm font-medium text-ink">
            Status <span className="text-red-600">*</span>
          </label>
          <select
            id="customer-status"
            name="status"
            className={inputClass("status")}
            value={values.status}
            onChange={(e) => updateField("status", e.target.value as CustomerInput["status"])}
            onBlur={() => handleBlur("status")}
            aria-invalid={Boolean(errors.status)}
          >
            {customerStatuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="customer-address" className="mb-1 block text-sm font-medium text-ink">
            Address <span className="text-red-600">*</span>
          </label>
          <textarea
            id="customer-address"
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
