import { customerTypes, type CustomerInput } from "../../types";

export type CustomerField = keyof CustomerInput;
export type CustomerValidationErrors = Partial<Record<CustomerField, string>>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_REGEX = /^[+\d\s\-()]+$/;
const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function validateCustomerField(field: CustomerField, values: CustomerInput): string {
  const value = String(values[field] ?? "").trim();

  switch (field) {
    case "name":
      if (!value) return "Customer name is required.";
      if (value.length < 2) return "Customer name must be at least 2 characters.";
      if (value.length > 100) return "Customer name must be 100 characters or fewer.";
      return "";

    case "type":
      if (!customerTypes.includes(values.type)) return "Select a valid customer type.";
      return "";

    case "companyName":
      if (values.type !== "Individual" && !value) {
        return `Company name is required for ${values.type} customers.`;
      }
      if (value.length > 120) return "Company name must be 120 characters or fewer.";
      return "";

    case "contactPerson":
      if (!value) return "Contact person is required.";
      if (value.length < 2) return "Contact person must be at least 2 characters.";
      if (value.length > 100) return "Contact person must be 100 characters or fewer.";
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

    case "address":
      if (!value) return "Address is required.";
      if (value.length < 5) return "Enter a complete address (at least 5 characters).";
      if (value.length > 300) return "Address must be 300 characters or fewer.";
      return "";

    case "gstNumber": {
      if (!value) return "";
      const upper = value.toUpperCase();
      if (!GST_REGEX.test(upper)) {
        return "Enter a valid 15-character GSTIN (e.g., 27AABCA1234F1Z5) or leave blank.";
      }
      return "";
    }

    case "status":
      if (values.status !== "Active" && values.status !== "Inactive") {
        return "Select a valid status.";
      }
      return "";

    default:
      return "";
  }
}

export function validateCustomer(values: CustomerInput): CustomerValidationErrors {
  const fields: CustomerField[] = [
    "name",
    "type",
    "companyName",
    "contactPerson",
    "phone",
    "email",
    "address",
    "gstNumber",
    "status",
  ];

  const errors: CustomerValidationErrors = {};
  for (const field of fields) {
    const message = validateCustomerField(field, values);
    if (message) errors[field] = message;
  }
  return errors;
}
