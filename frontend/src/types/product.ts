export const productCategories = [
  "Laptops & Desktops",
  "Monitors & Displays",
  "Networking",
  "Storage & Components",
  "Printers & Peripherals",
  "Power & UPS",
  "Software & Licenses",
  "Accessories",
] as const;
export type ProductCategory = (typeof productCategories)[number];

export const gstPercentages = [0, 5, 12, 18, 28] as const;
export type GstPercentage = (typeof gstPercentages)[number];

export const productStatuses = ["Active", "Inactive"] as const;
export type ProductStatus = (typeof productStatuses)[number];

export interface Product {
  id: string;
  name: string;
  code: string;
  category: ProductCategory;
  brand: string;
  purchasePrice: number;
  sellingPrice: number;
  gstPercent: GstPercentage;
  warrantyMonths: number;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
}

export type ProductInput = Omit<Product, "id" | "createdAt" | "updatedAt">;

export interface ProductFilters {
  query?: string;
  category?: ProductCategory | "";
  brand?: string;
  gstPercent?: GstPercentage | "";
  status?: ProductStatus | "";
}

export interface ProductService {
  list(filters?: ProductFilters): Promise<Product[]>;
  getById(id: string): Promise<Product>;
  create(input: ProductInput): Promise<Product>;
  update(id: string, input: ProductInput): Promise<Product>;
  remove(id: string): Promise<void>;
}
