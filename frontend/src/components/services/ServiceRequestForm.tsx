import { useState, type FormEvent } from "react";
import {
  categories,
  servicePriorities,
  statuses,
  type Customer,
  type Employee,
  type ServiceCategory,
  type ServicePriority,
  type ServiceRequestInput,
  type ServiceStatus,
} from "../../types";
import { fieldClass } from "../ui";
import {
  toServiceInput,
  validateServiceField,
  validateServiceForm,
  type ServiceRequestErrors,
  type ServiceRequestField,
  type ServiceRequestFormValues,
} from "./validation";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

const emptyValues: ServiceRequestFormValues = {
  customerId: "",
  category: "Installation",
  description: "",
  priority: "Medium",
  technicianName: "",
  date: todayIso(),
  serviceCharge: "",
  status: "Open",
};

interface ServiceRequestFormProps {
  customers: Customer[];
  activeEmployees: Employee[];
  initialValues?: ServiceRequestFormValues;
  submitLabel: string;
  onSubmit: (input: ServiceRequestInput) => Promise<void>;
  onCancel: () => void;
}

export default function ServiceRequestForm({
  customers,
  activeEmployees,
  initialValues,
  submitLabel,
  onSubmit,
  onCancel,
}: ServiceRequestFormProps) {
  const [values, setValues] = useState<ServiceRequestFormValues>(() =>
    initialValues ?? { ...emptyValues, date: todayIso() },
  );
  const [errors, setErrors] = useState<ServiceRequestErrors>({});
  const [touched, setTouched] = useState<Partial<Record<ServiceRequestField, boolean>>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const updateField = <K extends ServiceRequestField>(
    field: K,
    rawValue: ServiceRequestFormValues[K],
  ) => {
    const nextValues = { ...values, [field]: rawValue };
    setValues(nextValues);
    setFormError("");

    if (touched[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: validateServiceField(field, nextValues) || undefined,
      }));
    }
  };

  const handleBlur = (field: ServiceRequestField) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({
      ...prev,
      [field]: validateServiceField(field, values) || undefined,
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    const validationErrors = validateServiceForm(values);
    setErrors(validationErrors);
    setTouched({
      customerId: true,
      category: true,
      description: true,
      priority: true,
      technicianName: true,
      date: true,
      serviceCharge: true,
      status: true,
    });

    const firstInvalidField = Object.keys(validationErrors)[0] as ServiceRequestField | undefined;
    if (firstInvalidField) {
      const el = e.currentTarget.elements.namedItem(firstInvalidField) as HTMLElement | null;
      el?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(toServiceInput(values));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save service request.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (field: ServiceRequestField) =>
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
          <label htmlFor="sr-customer" className="mb-1 block text-sm font-medium text-ink">
            Customer <span className="text-red-600">*</span>
          </label>
          <select
            id="sr-customer"
            name="customerId"
            className={inputClass("customerId")}
            value={values.customerId}
            onChange={(e) => updateField("customerId", e.target.value)}
            onBlur={() => handleBlur("customerId")}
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
          <label htmlFor="sr-category" className="mb-1 block text-sm font-medium text-ink">
            Category <span className="text-red-600">*</span>
          </label>
          <select
            id="sr-category"
            name="category"
            className={inputClass("category")}
            value={values.category}
            onChange={(e) => updateField("category", e.target.value as ServiceCategory)}
            onBlur={() => handleBlur("category")}
          >
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          {errors.category && <p className="mt-1 text-xs text-red-600">{errors.category}</p>}
        </div>

        <div>
          <label htmlFor="sr-priority" className="mb-1 block text-sm font-medium text-ink">
            Priority <span className="text-red-600">*</span>
          </label>
          <select
            id="sr-priority"
            name="priority"
            className={inputClass("priority")}
            value={values.priority}
            onChange={(e) => updateField("priority", e.target.value as ServicePriority)}
            onBlur={() => handleBlur("priority")}
          >
            {servicePriorities.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          {errors.priority && <p className="mt-1 text-xs text-red-600">{errors.priority}</p>}
        </div>

        <div>
          <label htmlFor="sr-technician" className="mb-1 block text-sm font-medium text-ink">
            Technician name <span className="text-red-600">*</span>
          </label>
          {(() => {
            const savedTech = initialValues?.technicianName.trim() ?? "";
            const isLegacy =
              Boolean(savedTech) &&
              !activeEmployees.some(
                (emp) => emp.name.trim().toLowerCase() === savedTech.toLowerCase(),
              );
            return (
              <select
                id="sr-technician"
                name="technicianName"
                className={inputClass("technicianName")}
                value={values.technicianName}
                onChange={(e) => updateField("technicianName", e.target.value)}
                onBlur={() => handleBlur("technicianName")}
                aria-invalid={Boolean(errors.technicianName)}
              >
                <option value="">Select active employee…</option>
                {isLegacy && (
                  <option value={savedTech}>{savedTech} (saved / inactive)</option>
                )}
                {activeEmployees.map((emp) => (
                  <option key={emp.id} value={emp.name}>
                    {emp.name} — {emp.role}
                  </option>
                ))}
              </select>
            );
          })()}
          {errors.technicianName && <p className="mt-1 text-xs text-red-600">{errors.technicianName}</p>}
        </div>

        <div>
          <label htmlFor="sr-date" className="mb-1 block text-sm font-medium text-ink">
            Request date <span className="text-red-600">*</span>
          </label>
          <input
            id="sr-date"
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
          <label htmlFor="sr-charge" className="mb-1 block text-sm font-medium text-ink">
            Service charge (₹) <span className="text-red-600">*</span>
          </label>
          <input
            id="sr-charge"
            name="serviceCharge"
            type="number"
            min="0"
            step="0.01"
            className={`${inputClass("serviceCharge")} tabular-nums`}
            placeholder="0.00"
            value={values.serviceCharge}
            onChange={(e) => updateField("serviceCharge", e.target.value)}
            onBlur={() => handleBlur("serviceCharge")}
            aria-invalid={Boolean(errors.serviceCharge)}
          />
          {errors.serviceCharge ? (
            <p className="mt-1 text-xs text-red-600">{errors.serviceCharge}</p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">Enter 0 if covered under warranty/AMC.</p>
          )}
        </div>

        <div>
          <label htmlFor="sr-status" className="mb-1 block text-sm font-medium text-ink">
            Status <span className="text-red-600">*</span>
          </label>
          <select
            id="sr-status"
            name="status"
            className={inputClass("status")}
            value={values.status}
            onChange={(e) => updateField("status", e.target.value as ServiceStatus)}
            onBlur={() => handleBlur("status")}
          >
            {statuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          {errors.status && <p className="mt-1 text-xs text-red-600">{errors.status}</p>}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="sr-description" className="mb-1 block text-sm font-medium text-ink">
            Problem description <span className="text-red-600">*</span>
          </label>
          <textarea
            id="sr-description"
            name="description"
            rows={3}
            maxLength={500}
            className={inputClass("description")}
            placeholder="Describe the reported issue or work required…"
            value={values.description}
            onChange={(e) => updateField("description", e.target.value)}
            onBlur={() => handleBlur("description")}
            aria-invalid={Boolean(errors.description)}
          />
          {errors.description && <p className="mt-1 text-xs text-red-600">{errors.description}</p>}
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
