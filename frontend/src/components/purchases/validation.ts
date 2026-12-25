import {
  gstPercentages,
  purchaseStatuses,
  type GstPercentage,
  type PurchaseInput,
  type PurchaseStatus,
} from "../../types";

export interface PurchaseLineDraft {
  key: string;
  productId: string;
  quantity: string;
  purchasePrice: string;
  gstPercent: string;
}

export interface PurchaseFormValues {
  supplierId: string;
  date: string;
  status: PurchaseStatus;
  items: PurchaseLineDraft[];
}

export interface PurchaseLineErrors {
  productId?: string;
  quantity?: string;
  purchasePrice?: string;
  gstPercent?: string;
}

export interface PurchaseFormErrors {
  supplierId?: string;
  date?: string;
  status?: string;
  items?: string;
  lines: Record<string, PurchaseLineErrors>;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_QTY = 100_000;
const MAX_PRICE = 100_000_000;

export function validatePurchaseForm(values: PurchaseFormValues): PurchaseFormErrors {
  const errors: PurchaseFormErrors = { lines: {} };

  if (!values.supplierId.trim()) {
    errors.supplierId = "Select a supplier.";
  }

  const dateVal = values.date.trim();
  if (!dateVal) {
    errors.date = "Purchase date is required.";
  } else if (!DATE_REGEX.test(dateVal) || Number.isNaN(new Date(`${dateVal}T00:00:00`).getTime())) {
    errors.date = "Enter a valid date (YYYY-MM-DD).";
  }

  if (!purchaseStatuses.includes(values.status)) {
    errors.status = "Select a valid status.";
  }

  if (!values.items.length) {
    errors.items = "Add at least one product line item.";
    return errors;
  }

  const seenProducts = new Set<string>();
  for (const line of values.items) {
    const lineErr: PurchaseLineErrors = {};

    if (!line.productId.trim()) {
      lineErr.productId = "Select a product.";
    } else if (seenProducts.has(line.productId)) {
      lineErr.productId = "Duplicate product — combine into one line.";
    } else {
      seenProducts.add(line.productId);
    }

    const qty = line.quantity.trim();
    if (!qty) {
      lineErr.quantity = "Required.";
    } else if (!/^\d+$/.test(qty) || Number(qty) < 1 || Number(qty) > MAX_QTY) {
      lineErr.quantity = "Whole number ≥ 1.";
    }

    const price = line.purchasePrice.trim();
    if (!price) {
      lineErr.purchasePrice = "Required.";
    } else {
      const priceNum = Number(price);
      if (!Number.isFinite(priceNum) || priceNum < 0 || priceNum > MAX_PRICE) {
        lineErr.purchasePrice = "Valid price ≥ 0.";
      }
    }

    const gstNum = Number(line.gstPercent) as GstPercentage;
    if (!gstPercentages.includes(gstNum)) {
      lineErr.gstPercent = "Invalid GST.";
    }

    if (Object.keys(lineErr).length > 0) {
      errors.lines[line.key] = lineErr;
    }
  }

  return errors;
}

export function hasPurchaseErrors(errors: PurchaseFormErrors): boolean {
  return Boolean(
    errors.supplierId ||
      errors.date ||
      errors.status ||
      errors.items ||
      Object.keys(errors.lines).length > 0,
  );
}

export function toPurchaseInput(values: PurchaseFormValues): PurchaseInput {
  return {
    supplierId: values.supplierId,
    date: values.date.trim(),
    status: values.status,
    items: values.items.map((line) => ({
      productId: line.productId,
      quantity: Number(line.quantity),
      purchasePrice: Number(line.purchasePrice),
      gstPercent: Number(line.gstPercent) as GstPercentage,
    })),
  };
}
