import { purchasesMock } from "../../mocks/purchases";
import type {
  Purchase,
  PurchaseFilters,
  PurchaseInput,
  PurchaseItem,
  PurchaseItemInput,
  PurchaseItemRecord,
  PurchaseRecord,
  PurchaseService,
} from "../../types";
import { mockInventoryService } from "./inventory";
import { mockProductService } from "./products";
import { mockSupplierService } from "./suppliers";

const STORAGE_KEY = "it_crm_mock_purchases_v1";
const NEXT_ID_KEY = "it_crm_mock_purchase_next_id_v1";

const round2 = (n: number) => Math.round(n * 100) / 100;

function parseIdNumber(id: string): number {
  const num = Number.parseInt(id.replace(/\D+/g, ""), 10);
  return Number.isFinite(num) ? num : 0;
}

function loadInitialPurchases(): PurchaseRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PurchaseRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to seed data if storage is unavailable or corrupt.
  }
  return structuredClone(purchasesMock);
}

function loadNextIdSeq(items: PurchaseRecord[]): number {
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

let store: PurchaseRecord[] = loadInitialPurchases();
let nextIdSeq: number = loadNextIdSeq(store);

function persistNextId() {
  try {
    window.localStorage.setItem(NEXT_ID_KEY, String(nextIdSeq));
  } catch {
    // Ignore storage errors in mock mode.
  }
}

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage errors in mock mode.
  }
  persistNextId();
}

persistNextId();

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function nextId(): string {
  const existing = new Set(store.map((p) => p.id));
  while (existing.has(`PO-${nextIdSeq}`)) {
    nextIdSeq += 1;
  }
  const id = `PO-${nextIdSeq}`;
  nextIdSeq += 1;
  persistNextId();
  return id;
}

function comparePurchaseIds(a: Purchase, b: Purchase): number {
  const numA = parseIdNumber(a.id);
  const numB = parseIdNumber(b.id);
  if (numA !== numB) return numA - numB;
  return a.id.localeCompare(b.id);
}

function buildItemRecords(rawItems: PurchaseItemInput[]): PurchaseItemRecord[] {
  if (!rawItems.length) {
    throw new Error("Add at least one product to the purchase.");
  }

  const seen = new Set<string>();
  return rawItems.map((item) => {
    if (!item.productId) {
      throw new Error("Select a product for every line item.");
    }
    if (seen.has(item.productId)) {
      throw new Error("Each product can only appear once per purchase. Combine duplicate quantities.");
    }
    seen.add(item.productId);

    const quantity = Math.trunc(Number(item.quantity));
    if (!Number.isFinite(quantity) || quantity < 1) {
      throw new Error("Line item quantity must be a whole number of at least 1.");
    }
    const purchasePrice = round2(Number(item.purchasePrice));
    if (!Number.isFinite(purchasePrice) || purchasePrice < 0) {
      throw new Error("Line item purchase price must be a non-negative number.");
    }

    const lineSubtotal = round2(quantity * purchasePrice);
    const lineGst = round2((lineSubtotal * item.gstPercent) / 100);
    return {
      productId: item.productId,
      quantity,
      purchasePrice,
      gstPercent: item.gstPercent,
      lineSubtotal,
      lineGst,
      lineTotal: round2(lineSubtotal + lineGst),
    };
  });
}

function computeTotals(items: PurchaseItemRecord[]) {
  const subtotal = round2(items.reduce((sum, i) => sum + i.lineSubtotal, 0));
  const gstTotal = round2(items.reduce((sum, i) => sum + i.lineGst, 0));
  return { subtotal, gstTotal, total: round2(subtotal + gstTotal) };
}

async function validateReferences(supplierId: string, items: PurchaseItemRecord[]) {
  await mockSupplierService.getById(supplierId);
  for (const item of items) {
    await mockProductService.getById(item.productId);
  }
}

async function applyStockOnce(record: PurchaseRecord): Promise<PurchaseRecord> {
  if (record.stockApplied) {
    return record;
  }

  // Verify every product still exists before recording any movements.
  for (const item of record.items) {
    await mockProductService.getById(item.productId);
  }

  for (const item of record.items) {
    await mockInventoryService.recordMovement({
      productId: item.productId,
      type: "Stock in",
      quantity: item.quantity,
      date: record.date,
      reason: `Purchase order ${record.id} received`,
    });
  }

  return {
    ...record,
    status: "Received",
    stockApplied: true,
    stockAppliedAt: new Date().toISOString(),
    updatedAt: todayIso(),
  };
}

async function resolvePurchases(records: PurchaseRecord[]): Promise<Purchase[]> {
  const [suppliers, products] = await Promise.all([
    mockSupplierService.list(),
    mockProductService.list(),
  ]);
  const supplierMap = new Map(suppliers.map((s) => [s.id, s]));
  const productMap = new Map(products.map((p) => [p.id, p]));

  return records
    .map((record) => {
      const supplier = supplierMap.get(record.supplierId);
      const items: PurchaseItem[] = record.items.map((item) => {
        const product = productMap.get(item.productId);
        return {
          ...item,
          productName: product?.name ?? "Deleted product",
          productCode: product?.code ?? "",
          productExists: Boolean(product),
        };
      });

      return {
        ...record,
        supplierName: supplier?.companyName ?? "Deleted supplier",
        supplierExists: Boolean(supplier),
        items,
      };
    })
    .sort(comparePurchaseIds);
}

function applyFilters(items: Purchase[], filters?: PurchaseFilters): Purchase[] {
  if (!filters) return items;
  const q = filters.query?.trim().toLowerCase() ?? "";

  return items.filter((p) => {
    if (filters.supplierId && p.supplierId !== filters.supplierId) return false;
    if (filters.status && p.status !== filters.status) return false;
    if (!q) return true;

    const itemText = p.items.map((i) => `${i.productId} ${i.productName} ${i.productCode}`).join(" ");
    const haystack = `${p.id} ${p.supplierId} ${p.supplierName} ${p.date} ${p.status} ${itemText}`.toLowerCase();
    return haystack.includes(q);
  });
}

export const mockPurchaseService: PurchaseService = {
  async list(filters) {
    const resolved = await resolvePurchases(store);
    return structuredClone(applyFilters(resolved, filters));
  },

  async getById(id) {
    const found = store.find((p) => p.id === id);
    if (!found) throw new Error(`Purchase "${id}" was not found.`);
    const [resolved] = await resolvePurchases([found]);
    return structuredClone(resolved);
  },

  async create(input: PurchaseInput) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      throw new Error("Select a valid purchase date.");
    }
    const items = buildItemRecords(input.items);
    await validateReferences(input.supplierId, items);

    const now = todayIso();
    let record: PurchaseRecord = {
      id: nextId(),
      supplierId: input.supplierId,
      date: input.date,
      items,
      ...computeTotals(items),
      status: input.status,
      stockApplied: false,
      createdAt: now,
      updatedAt: now,
    };

    if (input.status === "Received") {
      record = await applyStockOnce(record);
    }

    store = [...store, record];
    persist();

    const [resolved] = await resolvePurchases([record]);
    return structuredClone(resolved);
  },

  async update(id, input: PurchaseInput) {
    const idx = store.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error(`Purchase "${id}" was not found.`);

    const existing = store[idx];
    if (existing.status === "Received" || existing.stockApplied) {
      throw new Error(`Received purchase "${id}" cannot be edited.`);
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      throw new Error("Select a valid purchase date.");
    }
    const items = buildItemRecords(input.items);
    await validateReferences(input.supplierId, items);

    let updated: PurchaseRecord = {
      ...existing,
      supplierId: input.supplierId,
      date: input.date,
      items,
      ...computeTotals(items),
      status: input.status,
      updatedAt: todayIso(),
    };

    if (input.status === "Received") {
      updated = await applyStockOnce(updated);
    }

    store = store.map((p, i) => (i === idx ? updated : p));
    persist();

    const [resolved] = await resolvePurchases([updated]);
    return structuredClone(resolved);
  },

  async markReceived(id) {
    const idx = store.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error(`Purchase "${id}" was not found.`);

    const existing = store[idx];
    if (existing.status === "Received" || existing.stockApplied) {
      throw new Error(`Purchase "${id}" has already been received.`);
    }
    if (existing.status === "Cancelled") {
      throw new Error(`Cancelled purchase "${id}" cannot be marked as received directly. Edit its status first if needed.`);
    }

    const updated = await applyStockOnce(existing);
    store = store.map((p, i) => (i === idx ? updated : p));
    persist();

    const [resolved] = await resolvePurchases([updated]);
    return structuredClone(resolved);
  },

  async remove(id) {
    const existing = store.find((p) => p.id === id);
    if (!existing) throw new Error(`Purchase "${id}" was not found.`);
    if (existing.status === "Received" || existing.stockApplied) {
      throw new Error(`Received purchase "${id}" cannot be deleted.`);
    }
    store = store.filter((p) => p.id !== id);
    persist();
  },
};
