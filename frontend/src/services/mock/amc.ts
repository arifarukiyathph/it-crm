import { amcMock } from "../../mocks/amc";
import type {
  AmcContract,
  AmcCoveredProduct,
  AmcFilters,
  AmcInput,
  AmcRecord,
  AmcRenewInput,
  AmcService,
  AmcStatus,
  AmcSummary,
} from "../../types";
import { mockCustomerService } from "./customers";
import { mockProductService } from "./products";

const STORAGE_KEY = "it_crm_mock_amc_v1";
const NEXT_ID_KEY = "it_crm_mock_amc_next_id_v1";

const round2 = (n: number) => Math.round(n * 100) / 100;

function parseIdNumber(id: string): number {
  const num = Number.parseInt(id.replace(/\D+/g, ""), 10);
  return Number.isFinite(num) ? num : 0;
}

function loadInitialContracts(): AmcRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AmcRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to seed data if storage is unavailable or corrupt.
  }
  return structuredClone(amcMock);
}

function loadNextIdSeq(items: AmcRecord[]): number {
  const maxExisting = items.reduce((acc, c) => Math.max(acc, parseIdNumber(c.id)), 1000);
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

let store: AmcRecord[] = loadInitialContracts();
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
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function parseUtcDate(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function deriveAmcStatus(
  startDate: string,
  endDate: string,
  cancelled: boolean,
  referenceDate = todayIso(),
): { status: AmcStatus; daysRemaining: number | null } {
  if (cancelled) return { status: "Cancelled", daysRemaining: null };

  const todayMs = parseUtcDate(referenceDate);
  const startMs = parseUtcDate(startDate);
  const endMs = parseUtcDate(endDate);
  const daysRemaining = Math.round((endMs - todayMs) / 86_400_000);

  if (todayMs < startMs) return { status: "Upcoming", daysRemaining };
  if (todayMs > endMs) return { status: "Expired", daysRemaining };
  if (daysRemaining <= 30) return { status: "Expiring soon", daysRemaining };
  return { status: "Active", daysRemaining };
}

function nextId(): string {
  const existing = new Set(store.map((c) => c.id));
  while (existing.has(`AMC-${nextIdSeq}`)) {
    nextIdSeq += 1;
  }
  const id = `AMC-${nextIdSeq}`;
  nextIdSeq += 1;
  persistNextId();
  return id;
}

function compareAmcIds(a: AmcContract, b: AmcContract): number {
  const numA = parseIdNumber(a.id);
  const numB = parseIdNumber(b.id);
  if (numA !== numB) return numA - numB;
  return a.id.localeCompare(b.id);
}

function validateDatesAndTerms(
  startDate: string,
  endDate: string,
  amount: number,
  visitsIncluded: number,
) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) throw new Error("Select a valid start date.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate)) throw new Error("Select a valid end date.");
  if (endDate <= startDate) throw new Error("End date must be after the start date.");
  if (!Number.isFinite(amount) || amount < 0) throw new Error("Amount must be a non-negative number.");
  if (!Number.isInteger(visitsIncluded) || visitsIncluded < 0) {
    throw new Error("Visits included must be a whole number (0 or greater).");
  }
}

async function validateReferences(customerId: string, productIds: string[]) {
  await mockCustomerService.getById(customerId);
  if (!productIds.length) throw new Error("Select at least one covered product.");
  for (const pid of productIds) {
    await mockProductService.getById(pid);
  }
}

async function resolveContracts(records: AmcRecord[]): Promise<AmcContract[]> {
  const [customers, products] = await Promise.all([
    mockCustomerService.list(),
    mockProductService.list(),
  ]);
  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const productMap = new Map(products.map((p) => [p.id, p]));
  const today = todayIso();

  return records
    .map((record) => {
      const customer = customerMap.get(record.customerId);
      const coveredProducts: AmcCoveredProduct[] = record.productIds.map((pid) => {
        const product = productMap.get(pid);
        return {
          productId: pid,
          productName: product?.name ?? "Deleted product",
          productCode: product?.code ?? "",
          productExists: Boolean(product),
        };
      });
      const { status, daysRemaining } = deriveAmcStatus(
        record.startDate,
        record.endDate,
        record.cancelled,
        today,
      );

      return {
        ...record,
        customerName: customer?.name ?? "Deleted customer",
        customerExists: Boolean(customer),
        coveredProducts,
        status,
        daysRemaining,
      };
    })
    .sort(compareAmcIds);
}

function applyFilters(items: AmcContract[], filters?: AmcFilters): AmcContract[] {
  if (!filters) return items;
  const q = filters.query?.trim().toLowerCase() ?? "";

  return items.filter((c) => {
    if (filters.customerId && c.customerId !== filters.customerId) return false;
    if (filters.status && c.status !== filters.status) return false;
    if (!q) return true;

    const productsText = c.coveredProducts
      .map((p) => `${p.productId} ${p.productName} ${p.productCode}`)
      .join(" ");
    const haystack = `${c.id} ${c.customerId} ${c.customerName} ${productsText} ${c.status} ${c.notes} ${c.startDate} ${c.endDate}`.toLowerCase();
    return haystack.includes(q);
  });
}

export const mockAmcService: AmcService = {
  async list(filters) {
    const resolved = await resolveContracts(store);
    return structuredClone(applyFilters(resolved, filters));
  },

  async getById(id) {
    const found = store.find((c) => c.id === id);
    if (!found) throw new Error(`AMC contract "${id}" was not found.`);
    const [resolved] = await resolveContracts([found]);
    return structuredClone(resolved);
  },

  async getSummary(): Promise<AmcSummary> {
    const resolved = await resolveContracts(store);
    return {
      total: resolved.length,
      upcoming: resolved.filter((c) => c.status === "Upcoming").length,
      active: resolved.filter((c) => c.status === "Active").length,
      expiringSoon: resolved.filter((c) => c.status === "Expiring soon").length,
      expired: resolved.filter((c) => c.status === "Expired").length,
      cancelled: resolved.filter((c) => c.status === "Cancelled").length,
    };
  },

  async create(input: AmcInput) {
    const amount = round2(Number(input.amount));
    const visitsIncluded = Math.trunc(Number(input.visitsIncluded));
    const productIds = Array.from(new Set(input.productIds));
    validateDatesAndTerms(input.startDate, input.endDate, amount, visitsIncluded);
    await validateReferences(input.customerId, productIds);

    const now = todayIso();
    const record: AmcRecord = {
      id: nextId(),
      customerId: input.customerId,
      productIds,
      startDate: input.startDate,
      endDate: input.endDate,
      amount,
      visitsIncluded,
      notes: input.notes.trim(),
      cancelled: Boolean(input.cancelled),
      createdAt: now,
      updatedAt: now,
    };

    store = [...store, record];
    persist();
    const [resolved] = await resolveContracts([record]);
    return structuredClone(resolved);
  },

  async update(id, input: AmcInput) {
    const idx = store.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error(`AMC contract "${id}" was not found.`);

    const amount = round2(Number(input.amount));
    const visitsIncluded = Math.trunc(Number(input.visitsIncluded));
    const productIds = Array.from(new Set(input.productIds));
    validateDatesAndTerms(input.startDate, input.endDate, amount, visitsIncluded);
    await validateReferences(input.customerId, productIds);

    const updated: AmcRecord = {
      ...store[idx],
      customerId: input.customerId,
      productIds,
      startDate: input.startDate,
      endDate: input.endDate,
      amount,
      visitsIncluded,
      notes: input.notes.trim(),
      cancelled: Boolean(input.cancelled),
      updatedAt: todayIso(),
    };

    store = store.map((c, i) => (i === idx ? updated : c));
    persist();
    const [resolved] = await resolveContracts([updated]);
    return structuredClone(resolved);
  },

  async renew(id, input: AmcRenewInput) {
    const source = store.find((c) => c.id === id);
    if (!source) throw new Error(`AMC contract "${id}" was not found.`);

    const amount = round2(Number(input.amount));
    const visitsIncluded = Math.trunc(Number(input.visitsIncluded));
    validateDatesAndTerms(input.startDate, input.endDate, amount, visitsIncluded);
    await validateReferences(source.customerId, source.productIds);

    const now = todayIso();
    const renewed: AmcRecord = {
      id: nextId(),
      customerId: source.customerId,
      productIds: [...source.productIds],
      startDate: input.startDate,
      endDate: input.endDate,
      amount,
      visitsIncluded,
      notes: input.notes.trim(),
      cancelled: false,
      renewedFromId: source.id,
      createdAt: now,
      updatedAt: now,
    };

    store = [...store, renewed];
    persist();
    const [resolved] = await resolveContracts([renewed]);
    return structuredClone(resolved);
  },

  async remove(id) {
    const exists = store.some((c) => c.id === id);
    if (!exists) throw new Error(`AMC contract "${id}" was not found.`);
    store = store.filter((c) => c.id !== id);
    persist();
  },
};
