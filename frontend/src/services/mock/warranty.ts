import type {
  Warranty,
  WarrantyClaim,
  WarrantyClaimInput,
  WarrantyFilters,
  WarrantyRecord,
  WarrantyService,
  WarrantyStatus,
  WarrantySummary,
} from "../../types";
import { mockCustomerService } from "./customers";
import { mockProductService } from "./products";
import { mockSaleService } from "./sales";

const WARRANTIES_KEY = "it_crm_mock_warranties_v1";
const NEXT_WAR_ID_KEY = "it_crm_mock_warranty_next_id_v1";
const CLAIMS_KEY = "it_crm_mock_warranty_claims_v1";
const NEXT_CLAIM_ID_KEY = "it_crm_mock_claim_next_id_v1";

function parseIdNumber(id: string): number {
  const num = Number.parseInt(id.replace(/\D+/g, ""), 10);
  return Number.isFinite(num) ? num : 0;
}

function loadArray<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as T[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to empty array if storage is unavailable or corrupt.
  }
  return [];
}

function loadNextSeq(key: string, items: { id: string }[]): number {
  const maxExisting = items.reduce((acc, i) => Math.max(acc, parseIdNumber(i.id)), 1000);
  let stored = 0;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = Number.parseInt(raw, 10);
      if (Number.isFinite(parsed)) stored = parsed;
    }
  } catch {
    // Ignore storage errors in mock mode.
  }
  return Math.max(stored, maxExisting + 1, 1001);
}

let warrantyStore: WarrantyRecord[] = loadArray<WarrantyRecord>(WARRANTIES_KEY);
let claimStore: WarrantyClaim[] = loadArray<WarrantyClaim>(CLAIMS_KEY);
let nextWarSeq = loadNextSeq(NEXT_WAR_ID_KEY, warrantyStore);
let nextClaimSeq = loadNextSeq(NEXT_CLAIM_ID_KEY, claimStore);

function persistWarranties() {
  try {
    window.localStorage.setItem(WARRANTIES_KEY, JSON.stringify(warrantyStore));
    window.localStorage.setItem(NEXT_WAR_ID_KEY, String(nextWarSeq));
  } catch {
    // Ignore storage errors in mock mode.
  }
}

function persistClaims() {
  try {
    window.localStorage.setItem(CLAIMS_KEY, JSON.stringify(claimStore));
    window.localStorage.setItem(NEXT_CLAIM_ID_KEY, String(nextClaimSeq));
  } catch {
    // Ignore storage errors in mock mode.
  }
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function parseUtcDate(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function computeEndDate(startDate: string, months: number): string {
  const [y, m, d] = startDate.split("-").map(Number);
  // Clamp to last day of target month before subtracting 1 day for inclusive term.
  const targetYear = y + Math.floor((m - 1 + months) / 12);
  const targetMonth = (m - 1 + months) % 12;
  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, daysInTargetMonth);
  const dt = new Date(Date.UTC(targetYear, targetMonth, clampedDay - 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function deriveStatus(endDate: string, referenceDate = todayIso()): {
  status: WarrantyStatus;
  daysRemaining: number;
} {
  const todayMs = parseUtcDate(referenceDate);
  const endMs = parseUtcDate(endDate);
  const daysRemaining = Math.round((endMs - todayMs) / 86_400_000);

  if (daysRemaining < 0) return { status: "Expired", daysRemaining };
  if (daysRemaining <= 30) return { status: "Expiring soon", daysRemaining };
  return { status: "Active", daysRemaining };
}

function nextWarrantyId(): string {
  const existing = new Set(warrantyStore.map((w) => w.id));
  while (existing.has(`WAR-${nextWarSeq}`)) {
    nextWarSeq += 1;
  }
  const id = `WAR-${nextWarSeq}`;
  nextWarSeq += 1;
  return id;
}

function nextClaimId(): string {
  const existing = new Set(claimStore.map((c) => c.id));
  while (existing.has(`CLM-${nextClaimSeq}`)) {
    nextClaimSeq += 1;
  }
  const id = `CLM-${nextClaimSeq}`;
  nextClaimSeq += 1;
  return id;
}

/**
 * Automatically creates warranty records from all Completed sales (including previously completed sales)
 * without creating duplicates and without modifying sales or inventory data.
 * Products with warrantyMonths <= 0 get no warranty record.
 */
async function syncFromCompletedSales() {
  const [completedSales, products] = await Promise.all([
    mockSaleService.list({ status: "Completed" }),
    mockProductService.list(),
  ]);
  const productMap = new Map(products.map((p) => [p.id, p]));
  const existingKeys = new Set(warrantyStore.map((w) => `${w.saleId}::${w.productId}`));

  let changed = false;
  const now = todayIso();

  for (const sale of completedSales) {
    for (const item of sale.items) {
      const key = `${sale.id}::${item.productId}`;
      if (existingKeys.has(key)) continue;

      const product = productMap.get(item.productId);
      if (!product || product.warrantyMonths <= 0) continue;

      const record: WarrantyRecord = {
        id: nextWarrantyId(),
        saleId: sale.id,
        customerId: sale.customerId,
        productId: product.id,
        quantity: item.quantity,
        warrantyMonths: product.warrantyMonths,
        startDate: sale.date,
        endDate: computeEndDate(sale.date, product.warrantyMonths),
        createdAt: now,
      };
      warrantyStore = [...warrantyStore, record];
      existingKeys.add(key);
      changed = true;
    }
  }

  if (changed) {
    persistWarranties();
  }
}

function compareWarrantyIds(a: Warranty, b: Warranty): number {
  const numA = parseIdNumber(a.id);
  const numB = parseIdNumber(b.id);
  if (numA !== numB) return numA - numB;
  return a.id.localeCompare(b.id);
}

async function resolveWarranties(records: WarrantyRecord[]): Promise<Warranty[]> {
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
      const product = productMap.get(record.productId);
      const { status, daysRemaining } = deriveStatus(record.endDate, today);
      const claims = claimStore
        .filter((c) => c.warrantyId === record.id)
        .sort((a, b) => {
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return parseIdNumber(b.id) - parseIdNumber(a.id);
        });

      return {
        ...record,
        customerName: customer?.name ?? "Deleted customer",
        customerExists: Boolean(customer),
        productName: product?.name ?? "Deleted product",
        productCode: product?.code ?? "",
        productExists: Boolean(product),
        status,
        daysRemaining,
        claims,
        claimCount: claims.length,
      };
    })
    .sort(compareWarrantyIds);
}

function applyFilters(items: Warranty[], filters?: WarrantyFilters): Warranty[] {
  if (!filters) return items;
  const q = filters.query?.trim().toLowerCase() ?? "";

  return items.filter((w) => {
    if (filters.customerId && w.customerId !== filters.customerId) return false;
    if (filters.status && w.status !== filters.status) return false;
    if (!q) return true;

    const claimText = w.claims.map((c) => `${c.id} ${c.issue} ${c.status}`).join(" ");
    const haystack = `${w.id} ${w.saleId} ${w.customerId} ${w.customerName} ${w.productId} ${w.productName} ${w.productCode} ${w.status} ${w.startDate} ${w.endDate} ${claimText}`.toLowerCase();
    return haystack.includes(q);
  });
}

export const mockWarrantyService: WarrantyService = {
  async list(filters) {
    await syncFromCompletedSales();
    const resolved = await resolveWarranties(warrantyStore);
    return structuredClone(applyFilters(resolved, filters));
  },

  async getById(id) {
    await syncFromCompletedSales();
    const found = warrantyStore.find((w) => w.id === id);
    if (!found) throw new Error(`Warranty "${id}" was not found.`);
    const [resolved] = await resolveWarranties([found]);
    return structuredClone(resolved);
  },

  async getSummary(): Promise<WarrantySummary> {
    await syncFromCompletedSales();
    const resolved = await resolveWarranties(warrantyStore);
    return {
      total: resolved.length,
      active: resolved.filter((w) => w.status === "Active").length,
      expiringSoon: resolved.filter((w) => w.status === "Expiring soon").length,
      expired: resolved.filter((w) => w.status === "Expired").length,
      totalClaims: claimStore.length,
    };
  },

  async recordClaim(warrantyId, input: WarrantyClaimInput) {
    await syncFromCompletedSales();
    const warranty = warrantyStore.find((w) => w.id === warrantyId);
    if (!warranty) throw new Error(`Warranty "${warrantyId}" was not found.`);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      throw new Error("Select a valid claim date.");
    }
    const issue = input.issue.trim();
    if (issue.length < 5) {
      throw new Error("Describe the issue (at least 5 characters).");
    }

    const claim: WarrantyClaim = {
      id: nextClaimId(),
      warrantyId,
      date: input.date,
      issue,
      status: input.status,
      createdAt: new Date().toISOString(),
    };
    claimStore = [claim, ...claimStore];
    persistClaims();

    const [resolved] = await resolveWarranties([warranty]);
    return structuredClone(resolved);
  },
};
