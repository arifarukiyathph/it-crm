import { useState, type FormEvent } from "react";
import { employeeDepartments, employeeStatuses, type EmployeeInput } from "../../types";
import { fieldClass } from "../ui";
import {
  validateEmployee,
  validateEmployeeField,
  type EmployeeField,
  type EmployeeValidationErrors,
} from "./validation";

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const emptyEmployee: EmployeeInput = {
  name: "",
  role: "",
  department: "Technical Support",
  phone: "",
  email: "",
  joiningDate: todayIso(),
  status: "Active",
};

interface EmployeeFormProps {
  initialValues?: EmployeeInput;
  submitLabel: string;
  onSubmit: (values: EmployeeInput) => Promise<void>;
  onCancel: () => void;
}

export default function EmployeeForm({
  initialValues,
  submitLabel,
  onSubmit,
  onCancel,
}: EmployeeFormProps) {
  const [values, setValues] = useState<EmployeeInput>(() =>
    initialValues ?? { ...emptyEmployee, joiningDate: todayIso() },
  );
  const [errors, setErrors] = useState<EmployeeValidationErrors>({});
  const [touched, setTouched] = useState<Partial<Record<EmployeeField, boolean>>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const updateField = <K extends EmployeeField>(field: K, value: EmployeeInput[K]) => {
    const nextValues = { ...values, [field]: value };
    setValues(nextValues);
    setFormError("");

    if (touched[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: validateEmployeeField(field, nextValues) || undefined,
      }));
    }
  };

  const handleBlur = (field: EmployeeField) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({
      ...prev,
      [field]: validateEmployeeField(field, values) || undefined,
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    const validationErrors = validateEmployee(values);
    setErrors(validationErrors);
    setTouched({
      name: true,
      role: true,
      department: true,
      phone: true,
      email: true,
      joiningDate: true,
      status: true,
    });

    const firstInvalidField = Object.keys(validationErrors)[0] as EmployeeField | undefined;
    if (firstInvalidField) {
      const el = e.currentTarget.elements.namedItem(firstInvalidField) as HTMLElement | null;
      el?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save employee.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (field: EmployeeField) =>
    `${fieldClass} w-full ${errors[field] ? "border-red-500 focus:border-red-500 focus:ring-red-200" : ""}`;

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {formError && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="emp-name" className="mb-1 block text-sm font-medium text-ink">
            Full name <span className="text-red-600">*</span>
          </label>
          <input
            id="emp-name"
            name="name"
            type="text"
            className={inputClass("name")}
            placeholder="e.g., Rahul More"
            value={values.name}
            onChange={(e) => updateField("name", e.target.value)}
            onBlur={() => handleBlur("name")}
            aria-invalid={Boolean(errors.name)}
          />
          {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="emp-role" className="mb-1 block text-sm font-medium text-ink">
            Role <span className="text-red-600">*</span>
          </label>
          <input
            id="emp-role"
            name="role"
            type="text"
            className={inputClass("role")}
            placeholder="e.g., Field Technician"
            value={values.role}
            onChange={(e) => updateField("role", e.target.value)}
            onBlur={() => handleBlur("role")}
            aria-invalid={Boolean(errors.role)}
          />
          {errors.role && <p className="mt-1 text-xs text-red-600">{errors.role}</p>}
        </div>

        <div>
          <label htmlFor="emp-department" className="mb-1 block text-sm font-medium text-ink">
            Department <span className="text-red-600">*</span>
          </label>
          <select
            id="emp-department"
            name="department"
            className={inputClass("department")}
            value={values.department}
            onChange={(e) => updateField("department", e.target.value as EmployeeInput["department"])}
            onBlur={() => handleBlur("department")}
          >
            {employeeDepartments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          {errors.department && <p className="mt-1 text-xs text-red-600">{errors.department}</p>}
        </div>

        <div>
          <label htmlFor="emp-status" className="mb-1 block text-sm font-medium text-ink">
            Status <span className="text-red-600">*</span>
          </label>
          <select
            id="emp-status"
            name="status"
            className={inputClass("status")}
            value={values.status}
            onChange={(e) => updateField("status", e.target.value as EmployeeInput["status"])}
            onBlur={() => handleBlur("status")}
          >
            {employeeStatuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="emp-phone" className="mb-1 block text-sm font-medium text-ink">
            Phone <span className="text-red-600">*</span>
          </label>
          <input
            id="emp-phone"
            name="phone"
            type="tel"
            className={`${inputClass("phone")} tabular-nums`}
            placeholder="+91 98221 10101"
            value={values.phone}
            onChange={(e) => updateField("phone", e.target.value)}
            onBlur={() => handleBlur("phone")}
            aria-invalid={Boolean(errors.phone)}
          />
          {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
        </div>

        <div>
          <label htmlFor="emp-email" className="mb-1 block text-sm font-medium text-ink">
            Email <span className="text-red-600">*</span>
          </label>
          <input
            id="emp-email"
            name="email"
            type="email"
            className={inputClass("email")}
            placeholder="name@company.com"
            value={values.email}
            onChange={(e) => updateField("email", e.target.value)}
            onBlur={() => handleBlur("email")}
            aria-invalid={Boolean(errors.email)}
          />
          {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="emp-joining" className="mb-1 block text-sm font-medium text-ink">
            Joining date <span className="text-red-600">*</span>
          </label>
          <input
            id="emp-joining"
            name="joiningDate"
            type="date"
            className={`${inputClass("joiningDate")} tabular-nums sm:max-w-xs`}
            value={values.joiningDate}
            onChange={(e) => updateField("joiningDate", e.target.value)}
            onBlur={() => handleBlur("joiningDate")}
            aria-invalid={Boolean(errors.joiningDate)}
          />
          {errors.joiningDate && <p className="mt-1 text-xs text-red-600">{errors.joiningDate}</p>}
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
