import {
  gstPercentages,
  productCategories,
  productStatuses,
  type GstPercentage,
  type ProductCategory,
  type ProductInput,
  type ProductStatus,
} from "../../types";

export interface ProductFormValues {
  name: string;
  code: string;
  category: ProductCategory;
  brand: string;
  purchasePrice: string;
  sellingPrice: string;
  gstPercent: string;
  warrantyMonths: string;
  status: ProductStatus;
}

export type ProductField = keyof ProductFormValues;
export type ProductValidationErrors = Partial<Record<ProductField, string>>;

const CODE_REGEX = /^[A-Z0-9][A-Z0-9\-_/.]*$/;
const MAX_PRICE = 100_000_000;
const MAX_WARRANTY_MONTHS = 120;

export function validateProductField(field: ProductField, values: ProductFormValues): string {
  const value = values[field].trim();

  switch (field) {
    case "name":
      if (!value) return "Product name is required.";
      if (value.length < 2) return "Product name must be at least 2 characters.";
      if (value.length > 120) return "Product name must be 120 characters or fewer.";
      return "";

    case "code": {
      if (!value) return "Product code is required.";
      const upper = value.toUpperCase();
      if (upper.length < 2) return "Product code must be at least 2 characters.";
      if (upper.length > 40) return "Product code must be 40 characters or fewer.";
      if (!CODE_REGEX.test(upper)) {
        return "Use letters, digits, hyphens, underscores, slashes, or dots (start with a letter or digit).";
      }
      return "";
    }

    case "category":
      if (!productCategories.includes(values.category)) return "Select a valid category.";
      return "";

    case "brand":
      if (!value) return "Brand is required.";
      if (value.length < 2) return "Brand must be at least 2 characters.";
      if (value.length > 80) return "Brand must be 80 characters or fewer.";
      return "";

    case "purchasePrice": {
      if (!value) return "Purchase price is required.";
      const num = Number(value);
      if (!Number.isFinite(num) || num < 0) return "Enter a valid non-negative purchase price.";
      if (num > MAX_PRICE) return "Purchase price is too large.";
      return "";
    }

    case "sellingPrice": {
      if (!value) return "Selling price is required.";
      const num = Number(value);
      if (!Number.isFinite(num) || num < 0) return "Enter a valid non-negative selling price.";
      if (num > MAX_PRICE) return "Selling price is too large.";
      return "";
    }

    case "gstPercent": {
      if (!value) return "GST percentage is required.";
      const num = Number(value) as GstPercentage;
      if (!gstPercentages.includes(num)) return "Select a valid GST slab (0%, 5%, 12%, 18%, or 28%).";
      return "";
    }

    case "warrantyMonths": {
      if (!value) return "Warranty period is required (enter 0 for no warranty).";
      if (!/^\d+$/.test(value)) return "Enter a whole number of months (0 to 120).";
      const num = Number(value);
      if (num < 0 || num > MAX_WARRANTY_MONTHS) {
        return `Warranty period must be between 0 and ${MAX_WARRANTY_MONTHS} months.`;
      }
      return "";
    }

    case "status":
      if (!productStatuses.includes(values.status)) return "Select a valid status.";
      return "";

    default:
      return "";
  }
}

export function validateProduct(values: ProductFormValues): ProductValidationErrors {
  const fields: ProductField[] = [
    "name",
    "code",
    "category",
    "brand",
    "purchasePrice",
    "sellingPrice",
    "gstPercent",
    "warrantyMonths",
    "status",
  ];

  const errors: ProductValidationErrors = {};
  for (const field of fields) {
    const message = validateProductField(field, values);
    if (message) errors[field] = message;
  }
  return errors;
}

export function toProductInput(values: ProductFormValues): ProductInput {
  return {
    name: values.name.trim(),
    code: values.code.trim().toUpperCase(),
    category: values.category,
    brand: values.brand.trim(),
    purchasePrice: Number(values.purchasePrice),
    sellingPrice: Number(values.sellingPrice),
    gstPercent: Number(values.gstPercent) as GstPercentage,
    warrantyMonths: Number(values.warrantyMonths),
    status: values.status,
  };
}
