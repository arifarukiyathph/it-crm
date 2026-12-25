import { quotationsMock } from "../../mocks/quotations";
import type {
  Product,
  Quotation,
  QuotationFilters,
  QuotationInput,
  QuotationItem,
  QuotationItemRecord,
  QuotationRecord,
  QuotationService,
} from "../../types";
import { mockCustomerService } from "./customers";
import { mockProductService } from "./products";

const STORAGE_KEY = "it_crm_mock_quotations_v1";
const NEXT_ID_KEY = "it_crm_mock_quotation_next_id_v1";

const round2 = (n: number) => Math.round(n * 100) / 100;

function parseIdNumber(id: string): number {
  const num = Number.parseInt(id.replace(/\D+/g, ""), 10);
  return Number.isFinite(num) ? num : 0;
}

function loadInitialQuotations(): QuotationRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as QuotationRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to seed data if storage is unavailable or corrupt.
  }
  return structuredClone(quotationsMock);
}

function loadNextIdSeq(items: QuotationRecord[]): number {
  const maxExisting = items.reduce((acc, q) => Math.max(acc, parseIdNumber(q.id)), 1000);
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

let store: QuotationRecord[] = loadInitialQuotations();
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
  const existing = new Set(store.map((q) => q.id));
  while (existing.has(`QT-${nextIdSeq}`)) {
    nextIdSeq += 1;
  }
  const id = `QT-${nextIdSeq}`;
  nextIdSeq += 1;
  persistNextId();
  return id;
}

function compareQuotationIds(a: Quotation, b: Quotation): number {
  const numA = parseIdNumber(a.id);
  const numB = parseIdNumber(b.id);
  if (numA !== numB) return numA - numB;
  return a.id.localeCompare(b.id);
}

async function computeRecord(input: QuotationInput): Promise<{
  items: QuotationItemRecord[];
  subtotal: number;
  discount: number;
  taxableAmount: number;
  gstTotal: number;
  total: number;
}> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error("Select a valid quotation date.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.validUntil)) {
    throw new Error("Select a valid expiry date.");
  }
  if (input.validUntil < input.date) {
    throw new Error("Valid-until date cannot be earlier than the quotation date.");
  }
  if (!input.items.length) {
    throw new Error("Add at least one product to the quotation.");
  }

  await mockCustomerService.getById(input.customerId);

  const seen = new Set<string>();
  const resolvedProducts: { product: Product; quantity: number; sellingPrice: number }[] = [];

  for (const line of input.items) {
    if (!line.productId) throw new Error("Select a product for every line item.");
    if (seen.has(line.productId)) {
      throw new Error("Each product can only appear once per quotation. Combine duplicate quantities.");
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
    throw new Error("Discount cannot exceed the quotation subtotal.");
  }

  const taxableAmount = round2(subtotal - discount);
  const ratio = subtotal > 0 ? taxableAmount / subtotal : 0;

  // Always pull GST percentage directly from each linked product record.
  const items: QuotationItemRecord[] = resolvedProducts.map(({ product, quantity, sellingPrice }) => {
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

async function resolveQuotations(records: QuotationRecord[]): Promise<Quotation[]> {
  const [customers, products] = await Promise.all([
    mockCustomerService.list(),
    mockProductService.list(),
  ]);
  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const productMap = new Map(products.map((p) => [p.id, p]));

  return records
    .map((record) => {
      const customer = customerMap.get(record.customerId);
      const items: QuotationItem[] = record.items.map((item) => {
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
        customerPhone: customer?.phone ?? "",
        customerEmail: customer?.email ?? "",
        customerAddress: customer?.address ?? "",
        customerGst: customer?.gstNumber ?? "",
        customerExists: Boolean(customer),
        items,
      };
    })
    .sort(compareQuotationIds);
}

function applyFilters(items: Quotation[], filters?: QuotationFilters): Quotation[] {
  if (!filters) return items;
  const q = filters.query?.trim().toLowerCase() ?? "";

  return items.filter((qt) => {
    if (filters.customerId && qt.customerId !== filters.customerId) return false;
    if (filters.status && qt.status !== filters.status) return false;
    if (!q) return true;

    const itemText = qt.items.map((i) => `${i.productId} ${i.productName} ${i.productCode}`).join(" ");
    const haystack = `${qt.id} ${qt.customerId} ${qt.customerName} ${qt.customerCompany} ${qt.date} ${qt.validUntil} ${qt.status} ${itemText}`.toLowerCase();
    return haystack.includes(q);
  });
}

export const mockQuotationService: QuotationService = {
  async list(filters) {
    const resolved = await resolveQuotations(store);
    return structuredClone(applyFilters(resolved, filters));
  },

  async getById(id) {
    const found = store.find((q) => q.id === id);
    if (!found) throw new Error(`Quotation "${id}" was not found.`);
    const [resolved] = await resolveQuotations([found]);
    return structuredClone(resolved);
  },

  async create(input: QuotationInput) {
    const computed = await computeRecord(input);
    const now = todayIso();
    const record: QuotationRecord = {
      id: nextId(),
      customerId: input.customerId,
      date: input.date,
      validUntil: input.validUntil,
      ...computed,
      status: input.status,
      createdAt: now,
      updatedAt: now,
    };

    store = [...store, record];
    persist();

    const [resolved] = await resolveQuotations([record]);
    return structuredClone(resolved);
  },

  async update(id, input: QuotationInput) {
    const idx = store.findIndex((q) => q.id === id);
    if (idx === -1) throw new Error(`Quotation "${id}" was not found.`);
    const computed = await computeRecord(input);

    const updated: QuotationRecord = {
      ...store[idx],
      customerId: input.customerId,
      date: input.date,
      validUntil: input.validUntil,
      ...computed,
      status: input.status,
      updatedAt: todayIso(),
    };

    store = store.map((q, i) => (i === idx ? updated : q));
    persist();

    const [resolved] = await resolveQuotations([updated]);
    return structuredClone(resolved);
  },

  async remove(id) {
    const exists = store.some((q) => q.id === id);
    if (!exists) throw new Error(`Quotation "${id}" was not found.`);
    store = store.filter((q) => q.id !== id);
    persist();
  },
};
