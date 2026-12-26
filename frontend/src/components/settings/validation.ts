export interface SettingsFormValues {
  businessName: string;
  address: string;
  phone: string;
  email: string;
  gstNumber: string;
  invoicePrefix: string;
  defaultLowStockLevel: string;
}

export type SettingsField = keyof SettingsFormValues;
export type SettingsValidationErrors = Partial<Record<SettingsField, string>>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_REGEX = /^[+\d\s\-()]+$/;
const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const PREFIX_REGEX = /^[A-Za-z0-9\-/_]+$/;

export function validateSettingsField(field: SettingsField, values: SettingsFormValues): string {
  const value = values[field].trim();

  switch (field) {
    case "businessName":
      if (!value) return "";
      if (value.length < 2) return "Business name must be at least 2 characters (or leave blank).";
      if (value.length > 120) return "Business name must be 120 characters or fewer.";
      return "";

    case "address":
      if (!value) return "";
      if (value.length > 300) return "Address must be 300 characters or fewer.";
      return "";

    case "phone": {
      if (!value) return "";
      if (!PHONE_CHARS_REGEX.test(value)) {
        return "Phone number can only include digits, spaces, +, -, and parentheses.";
      }
      const digits = value.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 15) {
        return "Enter a valid phone number with 10 to 15 digits (or leave blank).";
      }
      return "";
    }

    case "email":
      if (!value) return "";
      if (!EMAIL_REGEX.test(value)) return "Enter a valid email address (or leave blank).";
      if (value.length > 150) return "Email address must be 150 characters or fewer.";
      return "";

    case "gstNumber": {
      if (!value) return "";
      if (!GST_REGEX.test(value.toUpperCase())) {
        return "Enter a valid 15-character GSTIN (e.g., 27AAACI4567D1Z2) or leave blank.";
      }
      return "";
    }

    case "invoicePrefix":
      if (!value) return "Invoice number prefix is required.";
      if (value.length > 20) return "Invoice number prefix must be 20 characters or fewer.";
      if (!PREFIX_REGEX.test(value)) {
        return "Use only letters, numbers, hyphens (-), slashes (/), or underscores (_).";
      }
      return "";

    case "defaultLowStockLevel": {
      if (!value) return "Default low stock level is required.";
      if (!/^\d+$/.test(value)) {
        return "Enter a whole number of 0 or greater.";
      }
      const num = Number(value);
      if (!Number.isSafeInteger(num) || num < 0 || num > 100000) {
        return "Enter a whole number between 0 and 100000.";
      }
      return "";
    }

    default:
      return "";
  }
}

export function validateSettingsForm(values: SettingsFormValues): SettingsValidationErrors {
  const fields: SettingsField[] = [
    "businessName",
    "address",
    "phone",
    "email",
    "gstNumber",
    "invoicePrefix",
    "defaultLowStockLevel",
  ];

  const errors: SettingsValidationErrors = {};
  for (const field of fields) {
    const message = validateSettingsField(field, values);
    if (message) errors[field] = message;
  }
  return errors;
}
