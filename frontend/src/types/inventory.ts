import type { ProductCategory, ProductStatus } from "./product";

export const stockStatuses = ["In stock", "Low stock", "Out of stock"] as const;
export type StockStatus = (typeof stockStatuses)[number];

export const movementTypes = ["Stock in", "Stock out"] as const;
export type MovementType = (typeof movementTypes)[number];

export interface InventoryConfigRecord {
  productId: string;
  currentStock: number;
  reorderLevel: number;
  updatedAt: string;
}

export interface StockMovementRecord {
  id: string;
  productId: string;
  type: MovementType;
  quantity: number;
  date: string;
  reason: string;
  resultingStock: number;
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  productId: string;
  productName: string;
  productCode: string;
  category: ProductCategory;
  brand: string;
  productStatus: ProductStatus;
  currentStock: number;
  reorderLevel: number;
  stockStatus: StockStatus;
  updatedAt: string;
}

export interface StockMovement extends StockMovementRecord {
  productName: string;
  productCode: string;
  productExists: boolean;
}

export interface InventoryFilters {
  query?: string;
  category?: ProductCategory | "";
  brand?: string;
  stockStatus?: StockStatus | "";
}

export interface StockMovementInput {
  productId: string;
  type: MovementType;
  quantity: number;
  date: string;
  reason: string;
}

export interface InventorySummary {
  totalProducts: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
  totalUnits: number;
}

export interface InventoryService {
  list(filters?: InventoryFilters): Promise<InventoryItem[]>;
  getByProductId(productId: string): Promise<InventoryItem>;
  getSummary(): Promise<InventorySummary>;
  getMovements(productId?: string): Promise<StockMovement[]>;
  recordMovement(input: StockMovementInput): Promise<{ item: InventoryItem; movement: StockMovement }>;
  updateReorderLevel(productId: string, reorderLevel: number): Promise<InventoryItem>;
}
