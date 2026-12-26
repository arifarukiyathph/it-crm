import { productsMock } from "../../mocks/products";
import type { Product, ProductFilters, ProductInput, ProductService } from "../../types";

type ProductCreatedListener = (productId: string) => void | Promise<void>;
let onProductCreated: ProductCreatedListener | undefined;

export function registerOnProductCreated(listener: ProductCreatedListener) {
  onProductCreated = listener;
}

const STORAGE_KEY = "it_crm_mock_products_v1";
const NEXT_ID_KEY = "it_crm_mock_product_next_id_v1";

function parseIdNumber(id: string): number {
  const num = Number.parseInt(id.replace(/\D+/g, ""), 10);
  return Number.isFinite(num) ? num : 0;
}

function loadInitialProducts(): Product[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Product[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to in-memory seed data if storage is unavailable or corrupt.
  }
  return structuredClone(productsMock);
}

function loadNextIdSeq(items: Product[]): number {
  const maxExisting = items.reduce((acc, p) => Math.max(acc, parseIdNumber(p.id)), 1000);
  let stored = 0;
  try {
    const raw = window.localStorage.getItem(NEXT_ID_KEY);
    if (raw) {
      const parsed = Number.parseInt(raw, 10);
      if (Number.isFinite(parsed)) stored = parsed;
    }
  } catch {
    // Ignore storage errors in mock mode.
  }
  return Math.max(stored, maxExisting + 1, 1001);
}

let store: Product[] = loadInitialProducts();
let nextIdSeq: number = loadNextIdSeq(store);

function persistNextId() {
  try {
    window.localStorage.setItem(NEXT_ID_KEY, String(nextIdSeq));
  } catch {
    // Ignore storage quota/privacy-mode errors in mock mode.
  }
}

persistNextId();

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota/privacy-mode errors in mock mode.
  }
  persistNextId();
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function nextId(): string {
  const existing = new Set(store.map((p) => p.id));
  while (existing.has(`PROD-${nextIdSeq}`)) {
    nextIdSeq += 1;
  }
  const id = `PROD-${nextIdSeq}`;
  nextIdSeq += 1;
  persistNextId();
  return id;
}

function normalizeInput(input: ProductInput): ProductInput {
  return {
    name: input.name.trim(),
    code: input.code.trim().toUpperCase(),
    category: input.category,
    brand: input.brand.trim(),
    purchasePrice: Math.round(Number(input.purchasePrice) * 100) / 100,
    sellingPrice: Math.round(Number(input.sellingPrice) * 100) / 100,
    gstPercent: input.gstPercent,
    warrantyMonths: Math.trunc(Number(input.warrantyMonths)),
    status: input.status,
  };
}

function assertUniqueCode(input: ProductInput, excludeId?: string) {
  const duplicate = store.find(
    (p) => p.id !== excludeId && p.code.toUpperCase() === input.code.toUpperCase(),
  );
  if (duplicate) {
    throw new Error(`A product with code "${input.code}" already exists (${duplicate.name}).`);
  }
}

function compareProductIds(a: Product, b: Product): number {
  const numA = parseIdNumber(a.id);
  const numB = parseIdNumber(b.id);
  if (numA !== numB) return numA - numB;
  return a.id.localeCompare(b.id);
}

function applyFilters(items: Product[], filters?: ProductFilters): Product[] {
  if (!filters) return [...items].sort(compareProductIds);
  const q = filters.query?.trim().toLowerCase() ?? "";

  return items
    .filter((p) => {
      if (filters.category && p.category !== filters.category) return false;
      if (filters.brand && p.brand.toLowerCase() !== filters.brand.toLowerCase()) return false;
      if (filters.gstPercent !== "" && filters.gstPercent !== undefined && p.gstPercent !== filters.gstPercent) {
        return false;
      }
      if (filters.status && p.status !== filters.status) return false;
      if (!q) return true;

      const haystack = [p.id, p.name, p.code, p.category, p.brand].join(" ").toLowerCase();
      return haystack.includes(q);
    })
    .sort(compareProductIds);
}

export const mockProductService: ProductService = {
  async list(filters) {
    return structuredClone(applyFilters(store, filters));
  },

  async getById(id) {
    const found = store.find((p) => p.id === id);
    if (!found) throw new Error(`Product "${id}" was not found.`);
    return structuredClone(found);
  },

  async create(rawInput) {
    const input = normalizeInput(rawInput);
    assertUniqueCode(input);
    const now = todayIso();
    const created: Product = {
      id: nextId(),
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    store = [...store, created];
    persist();
    if (onProductCreated) {
      await onProductCreated(created.id);
    }
    return structuredClone(created);
  },

  async update(id, rawInput) {
    const idx = store.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error(`Product "${id}" was not found.`);
    const input = normalizeInput(rawInput);
    assertUniqueCode(input, id);
    const updated: Product = {
      ...store[idx],
      ...input,
      updatedAt: todayIso(),
    };
    store = store.map((p, i) => (i === idx ? updated : p));
    persist();
    return structuredClone(updated);
  },

  async remove(id) {
    const exists = store.some((p) => p.id === id);
    if (!exists) throw new Error(`Product "${id}" was not found.`);
    store = store.filter((p) => p.id !== id);
    persist();
  },
};
