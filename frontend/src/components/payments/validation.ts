import { paymentMethods, type PaymentInput, type PaymentMethod } from "../../types";

export interface PaymentFormValues {
  invoiceId: string;
  date: string;
  amount: string;
  method: PaymentMethod;
  referenceNote: string;
}

export type PaymentField = keyof PaymentFormValues;
export type PaymentFormErrors = Partial<Record<PaymentField, string>>;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const round2 = (n: number) => Math.round(n * 100) / 100;

export function validatePaymentField(
  field: PaymentField,
  values: PaymentFormValues,
  availableBalance?: number,
): string {
  const value = values[field].trim();

  switch (field) {
    case "invoiceId":
      if (!value) return "Select an invoice.";
      return "";

    case "date": {
      if (!value) return "Payment date is required.";
      if (!DATE_REGEX.test(value) || Number.isNaN(new Date(`${value}T00:00:00`).getTime())) {
        return "Enter a valid date (YYYY-MM-DD).";
      }
      return "";
    }

    case "amount": {
      if (!value) return "Amount is required.";
      const num = Number(value);
      if (!Number.isFinite(num) || num <= 0) {
        return "Payment amount must be greater than zero.";
      }
      if (availableBalance !== undefined) {
        if (availableBalance <= 0) {
          return "This invoice is already paid in full.";
        }
        if (round2(num) > round2(availableBalance) + 0.005) {
          return `Amount cannot exceed the remaining balance of ₹${availableBalance.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`;
        }
      }
      return "";
    }

    case "method":
      if (!paymentMethods.includes(values.method)) return "Select a valid payment method.";
      return "";

    case "referenceNote":
      if (!value) return "Reference note is required.";
      if (value.length < 2) return "Reference note must be at least 2 characters.";
      if (value.length > 200) return "Reference note must be 200 characters or fewer.";
      return "";

    default:
      return "";
  }
}

export function validatePaymentForm(
  values: PaymentFormValues,
  availableBalance?: number,
): PaymentFormErrors {
  const fields: PaymentField[] = ["invoiceId", "date", "amount", "method", "referenceNote"];
  const errors: PaymentFormErrors = {};
  for (const field of fields) {
    const msg = validatePaymentField(field, values, availableBalance);
    if (msg) errors[field] = msg;
  }
  return errors;
}

export function toPaymentInput(values: PaymentFormValues): PaymentInput {
  return {
    invoiceId: values.invoiceId,
    date: values.date.trim(),
    amount: round2(Number(values.amount)),
    method: values.method,
    referenceNote: values.referenceNote.trim(),
  };
}
