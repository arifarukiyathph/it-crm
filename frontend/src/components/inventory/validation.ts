import { movementTypes, type MovementType, type StockMovementInput } from "../../types";

export interface StockMovementFormValues {
  productId: string;
  type: MovementType;
  quantity: string;
  date: string;
  reason: string;
}

export type StockMovementField = keyof StockMovementFormValues;
export type StockMovementErrors = Partial<Record<StockMovementField, string>>;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_QUANTITY = 100_000;

export function validateMovementField(
  field: StockMovementField,
  values: StockMovementFormValues,
  availableStock?: number,
): string {
  const value = values[field].trim();

  switch (field) {
    case "productId":
      if (!value) return "Select a product.";
      return "";

    case "type":
      if (!movementTypes.includes(values.type)) return "Select a valid movement type.";
      return "";

    case "date": {
      if (!value) return "Date is required.";
      if (!DATE_REGEX.test(value)) return "Enter a valid date (YYYY-MM-DD).";
      const parsed = new Date(`${value}T00:00:00`);
      if (Number.isNaN(parsed.getTime())) return "Enter a valid calendar date.";
      return "";
    }

    case "quantity": {
      if (!value) return "Quantity is required.";
      if (!/^\d+$/.test(value)) return "Quantity must be a whole number.";
      const num = Number(value);
      if (num < 1) return "Quantity must be at least 1.";
      if (num > MAX_QUANTITY) return `Quantity must be ${MAX_QUANTITY.toLocaleString("en-IN")} or fewer.`;
      if (values.type === "Stock out" && availableStock !== undefined) {
        if (availableStock <= 0) {
          return "Cannot record stock out because current stock is 0.";
        }
        if (num > availableStock) {
          return `Cannot remove ${num} unit(s). Only ${availableStock} unit(s) available in stock.`;
        }
      }
      return "";
    }

    case "reason":
      if (!value) return "Reason is required.";
      if (value.length < 2) return "Reason must be at least 2 characters.";
      if (value.length > 200) return "Reason must be 200 characters or fewer.";
      return "";

    default:
      return "";
  }
}

export function validateMovement(
  values: StockMovementFormValues,
  availableStock?: number,
): StockMovementErrors {
  const fields: StockMovementField[] = ["productId", "type", "date", "quantity", "reason"];
  const errors: StockMovementErrors = {};
  for (const field of fields) {
    const message = validateMovementField(field, values, availableStock);
    if (message) errors[field] = message;
  }
  return errors;
}

export function toStockMovementInput(values: StockMovementFormValues): StockMovementInput {
  return {
    productId: values.productId,
    type: values.type,
    quantity: Number(values.quantity),
    date: values.date.trim(),
    reason: values.reason.trim(),
  };
}

export function validateReorderLevel(raw: string): string {
  const value = raw.trim();
  if (!value) return "Reorder level is required.";
  if (!/^\d+$/.test(value)) return "Enter a whole number (0 or greater).";
  const num = Number(value);
  if (num < 0 || num > MAX_QUANTITY) {
    return `Enter a number between 0 and ${MAX_QUANTITY.toLocaleString("en-IN")}.`;
  }
  return "";
}
