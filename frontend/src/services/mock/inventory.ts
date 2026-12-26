import { inventoryConfigsMock, stockMovementsMock } from "../../mocks/inventory";
import type {
  InventoryConfigRecord,
  InventoryFilters,
  InventoryItem,
  InventoryService,
  InventorySummary,
  Product,
  StockMovement,
  StockMovementInput,
  StockMovementRecord,
  StockStatus,
} from "../../types";
import { mockProductService, registerOnProductCreated } from "./products";
import { mockSettingsService } from "./settings";

const CONFIG_KEY = "it_crm_mock_inventory_v1";
const MOVEMENTS_KEY = "it_crm_mock_stock_movements_v1";
const NEXT_MOV_ID_KEY = "it_crm_mock_movement_next_id_v1";

function parseIdNumber(id: string): number {
  const num = Number.parseInt(id.replace(/\D+/g, ""), 10);
  return Number.isFinite(num) ? num : 0;
}

function loadConfigs(): InventoryConfigRecord[] {
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as InventoryConfigRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to seed data if storage is unavailable or corrupt.
  }
  return structuredClone(inventoryConfigsMock);
}

function loadMovements(): StockMovementRecord[] {
  try {
    const raw = window.localStorage.getItem(MOVEMENTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StockMovementRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to seed data if storage is unavailable or corrupt.
  }
  return structuredClone(stockMovementsMock);
}

function loadNextMovIdSeq(items: StockMovementRecord[]): number {
  const maxExisting = items.reduce((acc, m) => Math.max(acc, parseIdNumber(m.id)), 1000);
  let stored = 0;
  try {
    const raw = window.localStorage.getItem(NEXT_MOV_ID_KEY);
    if (raw) {
      const parsed = Number.parseInt(raw, 10);
      if (Number.isFinite(parsed)) stored = parsed;
    }
  } catch {
    // Ignore storage errors in mock mode.
  }
  return Math.max(stored, maxExisting + 1, 1001);
}

let configs: InventoryConfigRecord[] = loadConfigs();
let movements: StockMovementRecord[] = loadMovements();
let nextMovIdSeq: number = loadNextMovIdSeq(movements);

function persistNextMovId() {
  try {
    window.localStorage.setItem(NEXT_MOV_ID_KEY, String(nextMovIdSeq));
  } catch {
    // Ignore storage errors in mock mode.
  }
}

function persistAll() {
  try {
    window.localStorage.setItem(CONFIG_KEY, JSON.stringify(configs));
    window.localStorage.setItem(MOVEMENTS_KEY, JSON.stringify(movements));
  } catch {
    // Ignore storage errors in mock mode.
  }
  persistNextMovId();
}

persistNextMovId();

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function nextMovementId(): string {
  const existing = new Set(movements.map((m) => m.id));
  while (existing.has(`MOV-${nextMovIdSeq}`)) {
    nextMovIdSeq += 1;
  }
  const id = `MOV-${nextMovIdSeq}`;
  nextMovIdSeq += 1;
  persistNextMovId();
  return id;
}

export function deriveStockStatus(currentStock: number, reorderLevel: number): StockStatus {
  if (currentStock <= 0) return "Out of stock";
  if (currentStock <= reorderLevel) return "Low stock";
  return "In stock";
}

function compareProductIds(a: { productId: string }, b: { productId: string }): number {
  const numA = parseIdNumber(a.productId);
  const numB = parseIdNumber(b.productId);
  if (numA !== numB) return numA - numB;
  return a.productId.localeCompare(b.productId);
}

function toInventoryItem(product: Product, config?: InventoryConfigRecord): InventoryItem {
  const currentStock = Math.max(0, Math.trunc(config?.currentStock ?? 0));
  const reorderLevel = Math.max(0, Math.trunc(config?.reorderLevel ?? 0));
  return {
    id: product.id,
    productId: product.id,
    productName: product.name,
    productCode: product.code,
    category: product.category,
    brand: product.brand,
    productStatus: product.status,
    currentStock,
    reorderLevel,
    stockStatus: deriveStockStatus(currentStock, reorderLevel),
    updatedAt: config?.updatedAt ?? product.updatedAt,
  };
}

async function buildAllItems(): Promise<InventoryItem[]> {
  const products = await mockProductService.list();
  const byProductId = new Map(configs.map((c) => [c.productId, c]));
  return products.map((p) => toInventoryItem(p, byProductId.get(p.id))).sort(compareProductIds);
}

function applyFilters(items: InventoryItem[], filters?: InventoryFilters): InventoryItem[] {
  if (!filters) return items;
  const q = filters.query?.trim().toLowerCase() ?? "";

  return items.filter((item) => {
    if (filters.category && item.category !== filters.category) return false;
    if (filters.brand && item.brand.toLowerCase() !== filters.brand.toLowerCase()) return false;
    if (filters.stockStatus && item.stockStatus !== filters.stockStatus) return false;
    if (!q) return true;

    const haystack = [item.productId, item.productName, item.productCode, item.brand, item.category]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

async function resolveMovements(records: StockMovementRecord[]): Promise<StockMovement[]> {
  const products = await mockProductService.list();
  const byId = new Map(products.map((p) => [p.id, p]));

  return records
    .map((m) => {
      const product = byId.get(m.productId);
      return {
        ...m,
        productName: product?.name ?? "Deleted product",
        productCode: product?.code ?? "",
        productExists: Boolean(product),
      };
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      if (a.createdAt !== b.createdAt) return b.createdAt.localeCompare(a.createdAt);
      return parseIdNumber(b.id) - parseIdNumber(a.id);
    });
}

function upsertConfig(productId: string, updater: (prev: InventoryConfigRecord) => InventoryConfigRecord): InventoryConfigRecord {
  const idx = configs.findIndex((c) => c.productId === productId);
  const existing: InventoryConfigRecord =
    idx >= 0
      ? configs[idx]
      : { productId, currentStock: 0, reorderLevel: 0, updatedAt: todayIso() };
  const updated = updater(existing);
  if (idx >= 0) {
    configs = configs.map((c, i) => (i === idx ? updated : c));
  } else {
    configs = [...configs, updated];
  }
  return updated;
}

registerOnProductCreated(async (productId) => {
  if (configs.some((c) => c.productId === productId)) return;
  const settings = await mockSettingsService.get();
  configs = [
    ...configs,
    {
      productId,
      currentStock: 0,
      reorderLevel: Math.max(0, Math.trunc(settings.defaultLowStockLevel)),
      updatedAt: todayIso(),
    },
  ];
  persistAll();
});

export const mockInventoryService: InventoryService = {
  async list(filters) {
    const items = await buildAllItems();
    return structuredClone(applyFilters(items, filters));
  },

  async getByProductId(productId) {
    const product = await mockProductService.getById(productId);
    const config = configs.find((c) => c.productId === product.id);
    return structuredClone(toInventoryItem(product, config));
  },

  async getSummary() {
    const items = await buildAllItems();
    return {
      totalProducts: items.length,
      inStock: items.filter((i) => i.stockStatus === "In stock").length,
      lowStock: items.filter((i) => i.stockStatus === "Low stock").length,
      outOfStock: items.filter((i) => i.stockStatus === "Out of stock").length,
      totalUnits: items.reduce((sum, i) => sum + i.currentStock, 0),
    };
  },

  async getMovements(productId) {
    const matching = productId ? movements.filter((m) => m.productId === productId) : movements;
    return structuredClone(await resolveMovements(matching));
  },

  async recordMovement(input: StockMovementInput) {
    const product = await mockProductService.getById(input.productId);
    const quantity = Math.trunc(Number(input.quantity));
    if (!Number.isFinite(quantity) || quantity < 1) {
      throw new Error("Quantity must be a whole number greater than 0.");
    }
    const reason = input.reason.trim();
    if (reason.length < 2) {
      throw new Error("Reason is required (at least 2 characters).");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      throw new Error("Select a valid movement date.");
    }

    const currentConfig = configs.find((c) => c.productId === product.id);
    const currentStock = Math.max(0, Math.trunc(currentConfig?.currentStock ?? 0));
    const resultingStock = input.type === "Stock in" ? currentStock + quantity : currentStock - quantity;

    if (resultingStock < 0) {
      throw new Error(
        `Cannot remove ${quantity} unit(s). Only ${currentStock} unit(s) available for "${product.name}".`,
      );
    }

    const updatedConfig = upsertConfig(product.id, (prev) => ({
      ...prev,
      currentStock: resultingStock,
      updatedAt: input.date > prev.updatedAt ? input.date : todayIso(),
    }));

    const movementRecord: StockMovementRecord = {
      id: nextMovementId(),
      productId: product.id,
      type: input.type,
      quantity,
      date: input.date,
      reason,
      resultingStock,
      createdAt: new Date().toISOString(),
    };
    movements = [movementRecord, ...movements];
    persistAll();

    const item = toInventoryItem(product, updatedConfig);
    const [resolvedMovement] = await resolveMovements([movementRecord]);
    return structuredClone({ item, movement: resolvedMovement });
  },

  async updateReorderLevel(productId, rawReorderLevel) {
    const product = await mockProductService.getById(productId);
    const reorderLevel = Math.trunc(Number(rawReorderLevel));
    if (!Number.isFinite(reorderLevel) || reorderLevel < 0 || reorderLevel > 100000) {
      throw new Error("Reorder level must be a whole number between 0 and 100000.");
    }

    const updatedConfig = upsertConfig(product.id, (prev) => ({
      ...prev,
      reorderLevel,
      updatedAt: todayIso(),
    }));
    persistAll();

    return structuredClone(toInventoryItem(product, updatedConfig));
  },
};
