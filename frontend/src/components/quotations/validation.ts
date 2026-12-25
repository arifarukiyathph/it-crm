import { quotationStatuses, type QuotationInput, type QuotationStatus } from "../../types";

export interface QuotationLineDraft {
  key: string;
  productId: string;
  quantity: string;
  sellingPrice: string;
}

export interface QuotationFormValues {
  customerId: string;
  date: string;
  validUntil: string;
  discount: string;
  status: QuotationStatus;
  items: QuotationLineDraft[];
}

export interface QuotationLineErrors {
  productId?: string;
  quantity?: string;
  sellingPrice?: string;
}

export interface QuotationFormErrors {
  customerId?: string;
  date?: string;
  validUntil?: string;
  discount?: string;
  status?: string;
  items?: string;
  lines: Record<string, QuotationLineErrors>;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_QTY = 100_000;
const MAX_PRICE = 100_000_000;
const round2 = (n: number) => Math.round(n * 100) / 100;

function isValidDate(value: string): boolean {
  return DATE_REGEX.test(value) && !Number.isNaN(new Date(`${value}T00:00:00`).getTime());
}

export function validateQuotationForm(values: QuotationFormValues): QuotationFormErrors {
  const errors: QuotationFormErrors = { lines: {} };

  if (!values.customerId.trim()) {
    errors.customerId = "Select a customer.";
  }

  const dateVal = values.date.trim();
  if (!dateVal) {
    errors.date = "Quotation date is required.";
  } else if (!isValidDate(dateVal)) {
    errors.date = "Enter a valid date (YYYY-MM-DD).";
  }

  const validVal = values.validUntil.trim();
  if (!validVal) {
    errors.validUntil = "Valid-until date is required.";
  } else if (!isValidDate(validVal)) {
    errors.validUntil = "Enter a valid date (YYYY-MM-DD).";
  } else if (isValidDate(dateVal) && validVal < dateVal) {
    errors.validUntil = "Valid-until date cannot be earlier than the quotation date.";
  }

  if (!quotationStatuses.includes(values.status)) {
    errors.status = "Select a valid status.";
  }

  let subtotal = 0;

  if (!values.items.length) {
    errors.items = "Add at least one product line item.";
  } else {
    const seenProducts = new Set<string>();
    for (const line of values.items) {
      const lineErr: QuotationLineErrors = {};

      if (!line.productId.trim()) {
        lineErr.productId = "Select a product.";
      } else if (seenProducts.has(line.productId)) {
        lineErr.productId = "Duplicate product — combine into one line.";
      } else {
        seenProducts.add(line.productId);
      }

      const qty = line.quantity.trim();
      let qtyNum = 0;
      if (!qty) {
        lineErr.quantity = "Required.";
      } else if (!/^\d+$/.test(qty) || Number(qty) < 1 || Number(qty) > MAX_QTY) {
        lineErr.quantity = "Whole number ≥ 1.";
      } else {
        qtyNum = Number(qty);
      }

      const price = line.sellingPrice.trim();
      let priceNum = 0;
      if (!price) {
        lineErr.sellingPrice = "Required.";
      } else {
        const parsed = Number(price);
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > MAX_PRICE) {
          lineErr.sellingPrice = "Valid price ≥ 0.";
        } else {
          priceNum = parsed;
        }
      }

      subtotal = round2(subtotal + round2(qtyNum * priceNum));

      if (Object.keys(lineErr).length > 0) {
        errors.lines[line.key] = lineErr;
      }
    }
  }

  const discountVal = values.discount.trim();
  if (discountVal !== "") {
    const dNum = Number(discountVal);
    if (!Number.isFinite(dNum) || dNum < 0) {
      errors.discount = "Discount must be a non-negative amount.";
    } else if (subtotal > 0 && dNum > subtotal) {
      errors.discount = "Discount cannot exceed the subtotal.";
    } else if (subtotal === 0 && dNum > 0) {
      errors.discount = "Discount cannot exceed the subtotal.";
    }
  }

  return errors;
}

export function hasQuotationErrors(errors: QuotationFormErrors): boolean {
  return Boolean(
    errors.customerId ||
      errors.date ||
      errors.validUntil ||
      errors.discount ||
      errors.status ||
      errors.items ||
      Object.keys(errors.lines).length > 0,
  );
}

export function toQuotationInput(values: QuotationFormValues): QuotationInput {
  return {
    customerId: values.customerId,
    date: values.date.trim(),
    validUntil: values.validUntil.trim(),
    discount: values.discount.trim() === "" ? 0 : Number(values.discount),
    status: values.status,
    items: values.items.map((line) => ({
      productId: line.productId,
      quantity: Number(line.quantity),
      sellingPrice: Number(line.sellingPrice),
    })),
  };
}
