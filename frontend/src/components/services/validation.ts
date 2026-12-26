import {
  categories,
  servicePriorities,
  statuses,
  type ServiceCategory,
  type ServicePriority,
  type ServiceRequestInput,
  type ServiceStatus,
} from "../../types";

export interface ServiceRequestFormValues {
  customerId: string;
  category: ServiceCategory;
  description: string;
  priority: ServicePriority;
  technicianName: string;
  date: string;
  serviceCharge: string;
  status: ServiceStatus;
}

export type ServiceRequestField = keyof ServiceRequestFormValues;
export type ServiceRequestErrors = Partial<Record<ServiceRequestField, string>>;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_CHARGE = 10_000_000;
const round2 = (n: number) => Math.round(n * 100) / 100;

export function validateServiceField(
  field: ServiceRequestField,
  values: ServiceRequestFormValues,
): string {
  const value = values[field].trim();

  switch (field) {
    case "customerId":
      if (!value) return "Select a customer.";
      return "";

    case "category":
      if (!categories.includes(values.category)) return "Select a valid category.";
      return "";

    case "description":
      if (!value) return "Problem description is required.";
      if (value.length < 5) return "Description must be at least 5 characters.";
      if (value.length > 500) return "Description must be 500 characters or fewer.";
      return "";

    case "priority":
      if (!servicePriorities.includes(values.priority)) return "Select a valid priority.";
      return "";

    case "technicianName":
      if (!value) return "Technician name is required.";
      if (value.length < 2) return "Technician name must be at least 2 characters.";
      if (value.length > 100) return "Technician name must be 100 characters or fewer.";
      return "";

    case "date":
      if (!value) return "Request date is required.";
      if (!DATE_REGEX.test(value) || Number.isNaN(new Date(`${value}T00:00:00`).getTime())) {
        return "Enter a valid date (YYYY-MM-DD).";
      }
      return "";

    case "serviceCharge": {
      if (!value) return "Service charge is required (enter 0 if free/warranty).";
      const num = Number(value);
      if (!Number.isFinite(num) || num < 0) return "Enter a valid non-negative service charge.";
      if (num > MAX_CHARGE) return "Service charge is too large.";
      return "";
    }

    case "status":
      if (!statuses.includes(values.status)) return "Select a valid status.";
      return "";

    default:
      return "";
  }
}

export function validateServiceForm(values: ServiceRequestFormValues): ServiceRequestErrors {
  const fields: ServiceRequestField[] = [
    "customerId",
    "category",
    "description",
    "priority",
    "technicianName",
    "date",
    "serviceCharge",
    "status",
  ];
  const errors: ServiceRequestErrors = {};
  for (const field of fields) {
    const msg = validateServiceField(field, values);
    if (msg) errors[field] = msg;
  }
  return errors;
}

export function toServiceInput(values: ServiceRequestFormValues): ServiceRequestInput {
  return {
    customerId: values.customerId,
    category: values.category,
    description: values.description.trim(),
    priority: values.priority,
    technicianName: values.technicianName.trim(),
    date: values.date.trim(),
    serviceCharge: round2(Number(values.serviceCharge)),
    status: values.status,
  };
}
