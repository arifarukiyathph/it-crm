import { salesMock } from "../../mocks/sales";
import type {
  Product,
  Sale,
  SaleFilters,
  SaleInput,
  SaleItem,
  SaleItemRecord,
  SaleRecord,
  SaleService,
} from "../../types";
import { mockCustomerService } from "./customers";
import { mockInventoryService } from "./inventory";
import { mockProductService } from "./products";
import { mockQuotationService } from "./quotations";

const STORAGE_KEY = "it_crm_mock_sales_v1";
const NEXT_ID_KEY = "it_crm_mock_sale_next_id_v1";

const round2 = (n: number) => Math.round(n * 100) / 100;

function parseIdNumber(id: string): number {
  const num = Number.parseInt(id.replace(/\D+/g, ""), 10);
  return Number.isFinite(num) ? num : 0;
}

function loadInitialSales(): SaleRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SaleRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to seed data if storage is unavailable or corrupt.
  }
  return structuredClone(salesMock);
}

function loadNextIdSeq(items: SaleRecord[]): number {
  const maxExisting = items.reduce((acc, s) => Math.max(acc, parseIdNumber(s.id)), 1000);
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

let store: SaleRecord[] = loadInitialSales();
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
  const existing = new Set(store.map((s) => s.id));
  while (existing.has(`SALE-${nextIdSeq}`)) {
    nextIdSeq += 1;
  }
  const id = `SALE-${nextIdSeq}`;
  nextIdSeq += 1;
  persistNextId();
  return id;
}

function compareSaleIds(a: Sale, b: Sale): number {
  const numA = parseIdNumber(a.id);
  const numB = parseIdNumber(b.id);
  if (numA !== numB) return numA - numB;
  return a.id.localeCompare(b.id);
}

async function validateSourceQuotation(quotationId?: string, excludeSaleId?: string) {
  if (!quotationId) return;
  const quotation = await mockQuotationService.getById(quotationId);
  if (quotation.status !== "Accepted") {
    throw new Error(`Only Accepted quotations can be converted to a sale ("${quotationId}" is ${quotation.status}).`);
  }
  const alreadyUsed = store.find(
    (s) => s.id !== excludeSaleId && s.sourceQuotationId === quotationId,
  );
  if (alreadyUsed) {
    throw new Error(`Quotation "${quotationId}" has already been converted to sale "${alreadyUsed.id}".`);
  }
}

async function computeRecord(input: SaleInput, excludeSaleId?: string): Promise<{
  items: SaleItemRecord[];
  subtotal: number;
  discount: number;
  taxableAmount: number;
  gstTotal: number;
  total: number;
}> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error("Select a valid sale date.");
  }
  if (!input.items.length) {
    throw new Error("Add at least one product to the sale.");
  }

  await mockCustomerService.getById(input.customerId);
  await validateSourceQuotation(input.sourceQuotationId, excludeSaleId);

  const seen = new Set<string>();
  const resolvedProducts: { product: Product; quantity: number; sellingPrice: number }[] = [];

  for (const line of input.items) {
    if (!line.productId) throw new Error("Select a product for every line item.");
    if (seen.has(line.productId)) {
      throw new Error("Each product can only appear once per sale. Combine duplicate quantities.");
    }
    seen.add(line.productId);

    const product = await mockProductService.getById(line.productId);
    const quantity = Math.trunc(Number(line.quantity));
    if (!Number.isFinite(quantity) || quantity < 1) {
      throw new Error("Line item quantity must be a whole number of at least 1.");
    }
    const sellingPrice = round2(Number(line.sellingPrice));
    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
      throw new Error("Line item selling price must be a non-negative number.");
    }

    resolvedProducts.push({ product, quantity, sellingPrice });
  }

  const subtotal = round2(
    resolvedProducts.reduce((sum, entry) => sum + round2(entry.quantity * entry.sellingPrice), 0),
  );
  const discount = round2(Number(input.discount));
  if (!Number.isFinite(discount) || discount < 0) {
    throw new Error("Discount must be a non-negative amount.");
  }
  if (discount > subtotal) {
    throw new Error("Discount cannot exceed the sale subtotal.");
  }

  const taxableAmount = round2(subtotal - discount);
  const ratio = subtotal > 0 ? taxableAmount / subtotal : 0;

  const items: SaleItemRecord[] = resolvedProducts.map(({ product, quantity, sellingPrice }) => {
    const lineSubtotal = round2(quantity * sellingPrice);
    const lineGst = round2(lineSubtotal * ratio * (product.gstPercent / 100));
    return {
      productId: product.id,
      quantity,
      sellingPrice,
      gstPercent: product.gstPercent,
      lineSubtotal,
      lineGst,
      lineTotal: round2(lineSubtotal * ratio + lineGst),
    };
  });

  const gstTotal = round2(items.reduce((sum, i) => sum + i.lineGst, 0));
  return {
    items,
    subtotal,
    discount,
    taxableAmount,
    gstTotal,
    total: round2(taxableAmount + gstTotal),
  };
}

async function applyStockOutOnce(record: SaleRecord): Promise<SaleRecord> {
  if (record.stockApplied) {
    return record;
  }

  // Atomic pre-check: verify EVERY product has enough stock before deducting any unit.
  const shortages: string[] = [];
  for (const item of record.items) {
    const inv = await mockInventoryService.getByProductId(item.productId);
    if (item.quantity > inv.currentStock) {
      shortages.push(`"${inv.productName}" (${item.productId}): need ${item.quantity}, available ${inv.currentStock}`);
    }
  }

  if (shortages.length > 0) {
    throw new Error(`Insufficient stock to complete sale: ${shortages.join("; ")}.`);
  }

  for (const item of record.items) {
    await mockInventoryService.recordMovement({
      productId: item.productId,
      type: "Stock out",
      quantity: item.quantity,
      date: record.date,
      reason: `Sale ${record.id} completed`,
    });
  }

  return {
    ...record,
    status: "Completed",
    stockApplied: true,
    stockAppliedAt: new Date().toISOString(),
    updatedAt: todayIso(),
  };
}

async function resolveSales(records: SaleRecord[]): Promise<Sale[]> {
  const [customers, products] = await Promise.all([
    mockCustomerService.list(),
    mockProductService.list(),
  ]);
  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const productMap = new Map(products.map((p) => [p.id, p]));

  return records
    .map((record) => {
      const customer = customerMap.get(record.customerId);
      const items: SaleItem[] = record.items.map((item) => {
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
        customerName: customer?.name ?? "Deleted customer",
        customerCompany: customer?.companyName ?? "",
        customerExists: Boolean(customer),
        items,
      };
    })
    .sort(compareSaleIds);
}

function applyFilters(items: Sale[], filters?: SaleFilters): Sale[] {
  if (!filters) return items;
  const q = filters.query?.trim().toLowerCase() ?? "";

  return items.filter((s) => {
    if (filters.customerId && s.customerId !== filters.customerId) return false;
    if (filters.status && s.status !== filters.status) return false;
    if (!q) return true;

    const itemText = s.items.map((i) => `${i.productId} ${i.productName} ${i.productCode}`).join(" ");
    const haystack = `${s.id} ${s.customerId} ${s.customerName} ${s.customerCompany} ${s.sourceQuotationId ?? ""} ${s.date} ${s.status} ${itemText}`.toLowerCase();
    return haystack.includes(q);
  });
}

export const mockSaleService: SaleService = {
  async list(filters) {
    const resolved = await resolveSales(store);
    return structuredClone(applyFilters(resolved, filters));
  },

  async getById(id) {
    const found = store.find((s) => s.id === id);
    if (!found) throw new Error(`Sale "${id}" was not found.`);
    const [resolved] = await resolveSales([found]);
    return structuredClone(resolved);
  },

  async create(input: SaleInput) {
    const computed = await computeRecord(input);
    const now = todayIso();
    let record: SaleRecord = {
      id: nextId(),
      customerId: input.customerId,
      sourceQuotationId: input.sourceQuotationId || undefined,
      date: input.date,
      ...computed,
      status: input.status,
      stockApplied: false,
      createdAt: now,
      updatedAt: now,
    };

    if (input.status === "Completed") {
      record = await applyStockOutOnce(record);
    }

    store = [...store, record];
    persist();

    const [resolved] = await resolveSales([record]);
    return structuredClone(resolved);
  },

  async update(id, input: SaleInput) {
    const idx = store.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error(`Sale "${id}" was not found.`);

    const existing = store[idx];
    if (existing.status === "Completed" || existing.stockApplied) {
      throw new Error(`Completed sale "${id}" cannot be edited.`);
    }

    const computed = await computeRecord(input, id);
    let updated: SaleRecord = {
      ...existing,
      customerId: input.customerId,
      sourceQuotationId: input.sourceQuotationId || undefined,
      date: input.date,
      ...computed,
      status: input.status,
      updatedAt: todayIso(),
    };

    if (input.status === "Completed") {
      updated = await applyStockOutOnce(updated);
    }

    store = store.map((s, i) => (i === idx ? updated : s));
    persist();

    const [resolved] = await resolveSales([updated]);
    return structuredClone(resolved);
  },

  async markCompleted(id) {
    const idx = store.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error(`Sale "${id}" was not found.`);

    const existing = store[idx];
    if (existing.status === "Completed" || existing.stockApplied) {
      throw new Error(`Sale "${id}" has already been completed.`);
    }
    if (existing.status === "Cancelled") {
      throw new Error(`Cancelled sale "${id}" cannot be marked as completed directly. Edit its status first if needed.`);
    }

    const updated = await applyStockOutOnce(existing);
    store = store.map((s, i) => (i === idx ? updated : s));
    persist();

    const [resolved] = await resolveSales([updated]);
    return structuredClone(resolved);
  },

  async remove(id) {
    const existing = store.find((s) => s.id === id);
    if (!existing) throw new Error(`Sale "${id}" was not found.`);
    if (existing.status === "Completed" || existing.stockApplied) {
      throw new Error(`Completed sale "${id}" cannot be deleted.`);
    }
    store = store.filter((s) => s.id !== id);
    persist();
  },
};
