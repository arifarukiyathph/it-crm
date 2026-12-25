import type { Product, ProductFilters, ProductInput, ProductService } from "../../types";
import { del, get, post, put } from "./client";

function toQueryString(filters?: ProductFilters): string {
  if (!filters) return "";
  const params = new URLSearchParams();
  if (filters.query?.trim()) params.set("q", filters.query.trim());
  if (filters.category) params.set("category", filters.category);
  if (filters.brand) params.set("brand", filters.brand);
  if (filters.gstPercent !== "" && filters.gstPercent !== undefined) {
    params.set("gstPercent", String(filters.gstPercent));
  }
  if (filters.status) params.set("status", filters.status);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * REST adapter prepared for future Flask + MySQL endpoints:
 *   GET    /api/products?q=&category=&brand=&gstPercent=&status=
 *   GET    /api/products/:id
 *   POST   /api/products
 *   PUT    /api/products/:id
 *   DELETE /api/products/:id
 */
export const apiProductService: ProductService = {
  list: (filters) => get<Product[]>(`/products${toQueryString(filters)}`),
  getById: (id) => get<Product>(`/products/${encodeURIComponent(id)}`),
  create: (input: ProductInput) => post<Product>("/products", input),
  update: (id, input: ProductInput) => put<Product>(`/products/${encodeURIComponent(id)}`, input),
  remove: (id) => del<void>(`/products/${encodeURIComponent(id)}`),
};
