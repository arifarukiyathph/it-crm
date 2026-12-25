import type {
  InventoryFilters,
  InventoryItem,
  InventoryService,
  InventorySummary,
  StockMovement,
  StockMovementInput,
} from "../../types";
import { get, patch, post } from "./client";

function toQueryString(filters?: InventoryFilters): string {
  if (!filters) return "";
  const params = new URLSearchParams();
  if (filters.query?.trim()) params.set("q", filters.query.trim());
  if (filters.category) params.set("category", filters.category);
  if (filters.brand) params.set("brand", filters.brand);
  if (filters.stockStatus) params.set("stockStatus", filters.stockStatus);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * REST adapter prepared for future Flask + MySQL endpoints:
 *   GET   /api/inventory?q=&category=&brand=&stockStatus=
 *   GET   /api/inventory/summary
 *   GET   /api/inventory/:productId
 *   PATCH /api/inventory/:productId/reorder-level
 *   GET   /api/inventory/movements?productId=
 *   POST  /api/inventory/movements
 */
export const apiInventoryService: InventoryService = {
  list: (filters) => get<InventoryItem[]>(`/inventory${toQueryString(filters)}`),
  getByProductId: (productId) => get<InventoryItem>(`/inventory/${encodeURIComponent(productId)}`),
  getSummary: () => get<InventorySummary>("/inventory/summary"),
  getMovements: (productId) =>
    get<StockMovement[]>(
      productId ? `/inventory/movements?productId=${encodeURIComponent(productId)}` : "/inventory/movements",
    ),
  recordMovement: (input: StockMovementInput) =>
    post<{ item: InventoryItem; movement: StockMovement }>("/inventory/movements", input),
  updateReorderLevel: (productId, reorderLevel) =>
    patch<InventoryItem>(`/inventory/${encodeURIComponent(productId)}/reorder-level`, { reorderLevel }),
};
