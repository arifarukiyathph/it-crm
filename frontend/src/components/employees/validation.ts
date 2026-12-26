import { employeeDepartments, employeeStatuses, type EmployeeInput } from "../../types";

export type EmployeeField = keyof EmployeeInput;
export type EmployeeValidationErrors = Partial<Record<EmployeeField, string>>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_REGEX = /^[+\d\s\-()]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function validateEmployeeField(field: EmployeeField, values: EmployeeInput): string {
  const value = String(values[field] ?? "").trim();

  switch (field) {
    case "name":
      if (!value) return "Employee name is required.";
      if (value.length < 2) return "Name must be at least 2 characters.";
      if (value.length > 100) return "Name must be 100 characters or fewer.";
      return "";

    case "role":
      if (!value) return "Role is required.";
      if (value.length < 2) return "Role must be at least 2 characters.";
      if (value.length > 80) return "Role must be 80 characters or fewer.";
      return "";

    case "department":
      if (!employeeDepartments.includes(values.department)) return "Select a valid department.";
      return "";

    case "phone": {
      if (!value) return "Phone number is required.";
      if (!PHONE_CHARS_REGEX.test(value)) {
        return "Phone number can only include digits, spaces, +, -, and parentheses.";
      }
      const digits = value.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 15) {
        return "Enter a valid phone number with 10 to 15 digits.";
      }
      return "";
    }

    case "email":
      if (!value) return "Email address is required.";
      if (!EMAIL_REGEX.test(value)) return "Enter a valid email address.";
      if (value.length > 150) return "Email address must be 150 characters or fewer.";
      return "";

    case "joiningDate":
      if (!value) return "Joining date is required.";
      if (!DATE_REGEX.test(value) || Number.isNaN(new Date(`${value}T00:00:00`).getTime())) {
        return "Enter a valid joining date (YYYY-MM-DD).";
      }
      return "";

    case "status":
      if (!employeeStatuses.includes(values.status)) return "Select a valid status.";
      return "";

    default:
      return "";
  }
}

export function validateEmployee(values: EmployeeInput): EmployeeValidationErrors {
  const fields: EmployeeField[] = [
    "name",
    "role",
    "department",
    "phone",
    "email",
    "joiningDate",
    "status",
  ];
  const errors: EmployeeValidationErrors = {};
  for (const field of fields) {
    const msg = validateEmployeeField(field, values);
    if (msg) errors[field] = msg;
  }
  return errors;
}
