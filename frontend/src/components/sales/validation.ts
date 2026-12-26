import { saleStatuses, type SaleInput, type SaleStatus } from "../../types";

export interface SaleLineDraft {
  key: string;
  productId: string;
  quantity: string;
  sellingPrice: string;
}

export interface SaleFormValues {
  customerId: string;
  sourceQuotationId?: string;
  date: string;
  discount: string;
  status: SaleStatus;
  items: SaleLineDraft[];
}

export interface SaleLineErrors {
  productId?: string;
  quantity?: string;
  sellingPrice?: string;
}

export interface SaleFormErrors {
  customerId?: string;
  date?: string;
  discount?: string;
  status?: string;
  items?: string;
  lines: Record<string, SaleLineErrors>;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_QTY = 100_000;
const MAX_PRICE = 100_000_000;
const round2 = (n: number) => Math.round(n * 100) / 100;

function isValidDate(value: string): boolean {
  return DATE_REGEX.test(value) && !Number.isNaN(new Date(`${value}T00:00:00`).getTime());
}

export function validateSaleForm(values: SaleFormValues): SaleFormErrors {
  const errors: SaleFormErrors = { lines: {} };

  if (!values.customerId.trim()) {
    errors.customerId = "Select a customer.";
  }

  const dateVal = values.date.trim();
  if (!dateVal) {
    errors.date = "Sale date is required.";
  } else if (!isValidDate(dateVal)) {
    errors.date = "Enter a valid date (YYYY-MM-DD).";
  }

  if (!saleStatuses.includes(values.status)) {
    errors.status = "Select a valid status.";
  }

  let subtotal = 0;

  if (!values.items.length) {
    errors.items = "Add at least one product line item.";
  } else {
    const seenProducts = new Set<string>();
    for (const line of values.items) {
      const lineErr: SaleLineErrors = {};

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
    } else if (dNum > subtotal) {
      errors.discount = "Discount cannot exceed the subtotal.";
    }
  }

  return errors;
}

export function hasSaleErrors(errors: SaleFormErrors): boolean {
  return Boolean(
    errors.customerId ||
      errors.date ||
      errors.discount ||
      errors.status ||
      errors.items ||
      Object.keys(errors.lines).length > 0,
  );
}

export function toSaleInput(values: SaleFormValues): SaleInput {
  return {
    customerId: values.customerId,
    sourceQuotationId: values.sourceQuotationId || undefined,
    date: values.date.trim(),
    discount: values.discount.trim() === "" ? 0 : Number(values.discount),
    status: values.status,
    items: values.items.map((line) => ({
      productId: line.productId,
      quantity: Number(line.quantity),
      sellingPrice: Number(line.sellingPrice),
    })),
  };
}
