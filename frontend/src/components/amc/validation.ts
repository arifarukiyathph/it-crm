import type { AmcInput, AmcRenewInput } from "../../types";

export interface AmcFormValues {
  customerId: string;
  productIds: string[];
  startDate: string;
  endDate: string;
  amount: string;
  visitsIncluded: string;
  notes: string;
  cancelled: boolean;
}

export interface AmcFormErrors {
  customerId?: string;
  productIds?: string;
  startDate?: string;
  endDate?: string;
  amount?: string;
  visitsIncluded?: string;
  notes?: string;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_AMOUNT = 100_000_000;
const MAX_VISITS = 365;
const round2 = (n: number) => Math.round(n * 100) / 100;

function isValidDate(value: string): boolean {
  return DATE_REGEX.test(value) && !Number.isNaN(new Date(`${value}T00:00:00`).getTime());
}

export function validateAmcForm(values: AmcFormValues, skipCustomerAndProducts = false): AmcFormErrors {
  const errors: AmcFormErrors = {};

  if (!skipCustomerAndProducts) {
    if (!values.customerId.trim()) errors.customerId = "Select a customer.";
    if (!values.productIds.length) errors.productIds = "Select at least one covered product.";
  }

  const startVal = values.startDate.trim();
  if (!startVal) {
    errors.startDate = "Start date is required.";
  } else if (!isValidDate(startVal)) {
    errors.startDate = "Enter a valid date (YYYY-MM-DD).";
  }

  const endVal = values.endDate.trim();
  if (!endVal) {
    errors.endDate = "End date is required.";
  } else if (!isValidDate(endVal)) {
    errors.endDate = "Enter a valid date (YYYY-MM-DD).";
  } else if (isValidDate(startVal) && endVal <= startVal) {
    errors.endDate = "End date must be after the start date.";
  }

  const amtVal = values.amount.trim();
  if (!amtVal) {
    errors.amount = "Contract amount is required.";
  } else {
    const num = Number(amtVal);
    if (!Number.isFinite(num) || num < 0) errors.amount = "Enter a valid non-negative amount.";
    else if (num > MAX_AMOUNT) errors.amount = "Amount is too large.";
  }

  const visitsVal = values.visitsIncluded.trim();
  if (!visitsVal) {
    errors.visitsIncluded = "Number of visits is required.";
  } else if (!/^\d+$/.test(visitsVal) || Number(visitsVal) > MAX_VISITS) {
    errors.visitsIncluded = `Enter a whole number between 0 and ${MAX_VISITS}.`;
  }

  if (values.notes.trim().length > 500) {
    errors.notes = "Notes must be 500 characters or fewer.";
  }

  return errors;
}

export function toAmcInput(values: AmcFormValues): AmcInput {
  return {
    customerId: values.customerId,
    productIds: values.productIds,
    startDate: values.startDate.trim(),
    endDate: values.endDate.trim(),
    amount: round2(Number(values.amount)),
    visitsIncluded: Number(values.visitsIncluded),
    notes: values.notes.trim(),
    cancelled: values.cancelled,
  };
}

export function toAmcRenewInput(values: AmcFormValues): AmcRenewInput {
  return {
    startDate: values.startDate.trim(),
    endDate: values.endDate.trim(),
    amount: round2(Number(values.amount)),
    visitsIncluded: Number(values.visitsIncluded),
    notes: values.notes.trim(),
  };
}
