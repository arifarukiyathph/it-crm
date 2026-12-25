import { suppliersMock } from "../../mocks/suppliers";
import type { Supplier, SupplierFilters, SupplierInput, SupplierService } from "../../types";

const STORAGE_KEY = "it_crm_mock_suppliers_v1";
const NEXT_ID_KEY = "it_crm_mock_supplier_next_id_v1";

function parseIdNumber(id: string): number {
  const num = Number.parseInt(id.replace(/\D+/g, ""), 10);
  return Number.isFinite(num) ? num : 0;
}

function loadInitialSuppliers(): Supplier[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Supplier[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to in-memory seed data if storage is unavailable or corrupt.
  }
  return structuredClone(suppliersMock);
}

function loadNextIdSeq(items: Supplier[]): number {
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

let store: Supplier[] = loadInitialSuppliers();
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
  const existing = new Set(store.map((s) => s.id));
  while (existing.has(`SUP-${nextIdSeq}`)) {
    nextIdSeq += 1;
  }
  const id = `SUP-${nextIdSeq}`;
  nextIdSeq += 1;
  persistNextId();
  return id;
}

function normalizeInput(input: SupplierInput): SupplierInput {
  return {
    companyName: input.companyName.trim(),
    contactPerson: input.contactPerson.trim(),
    phone: input.phone.trim(),
    email: input.email.trim().toLowerCase(),
    address: input.address.trim(),
    gstNumber: input.gstNumber.trim().toUpperCase(),
    status: input.status,
  };
}

function assertUnique(input: SupplierInput, excludeId?: string) {
  const duplicateEmail = store.find(
    (s) => s.id !== excludeId && s.email.toLowerCase() === input.email.toLowerCase(),
  );
  if (duplicateEmail) {
    throw new Error(`A supplier with email "${input.email}" already exists (${duplicateEmail.companyName}).`);
  }

  if (input.gstNumber) {
    const duplicateGst = store.find(
      (s) => s.id !== excludeId && s.gstNumber && s.gstNumber.toUpperCase() === input.gstNumber.toUpperCase(),
    );
    if (duplicateGst) {
      throw new Error(`A supplier with GST number "${input.gstNumber}" already exists (${duplicateGst.companyName}).`);
    }
  }
}

function compareSupplierIds(a: Supplier, b: Supplier): number {
  const numA = parseIdNumber(a.id);
  const numB = parseIdNumber(b.id);
  if (numA !== numB) return numA - numB;
  return a.id.localeCompare(b.id);
}

function applyFilters(items: Supplier[], filters?: SupplierFilters): Supplier[] {
  if (!filters) return [...items].sort(compareSupplierIds);
  const q = filters.query?.trim().toLowerCase() ?? "";

  return items
    .filter((s) => {
      if (filters.status && s.status !== filters.status) return false;
      if (filters.gst === "registered" && !s.gstNumber) return false;
      if (filters.gst === "unregistered" && s.gstNumber) return false;
      if (!q) return true;

      const haystack = [
        s.id,
        s.companyName,
        s.contactPerson,
        s.phone,
        s.email,
        s.address,
        s.gstNumber,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    })
    .sort(compareSupplierIds);
}

export const mockSupplierService: SupplierService = {
  async list(filters) {
    return structuredClone(applyFilters(store, filters));
  },

  async getById(id) {
    const found = store.find((s) => s.id === id);
    if (!found) throw new Error(`Supplier "${id}" was not found.`);
    return structuredClone(found);
  },

  async create(rawInput) {
    const input = normalizeInput(rawInput);
    assertUnique(input);
    const now = todayIso();
    const created: Supplier = {
      id: nextId(),
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    store = [...store, created];
    persist();
    return structuredClone(created);
  },

  async update(id, rawInput) {
    const idx = store.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error(`Supplier "${id}" was not found.`);
    const input = normalizeInput(rawInput);
    assertUnique(input, id);
    const updated: Supplier = {
      ...store[idx],
      ...input,
      updatedAt: todayIso(),
    };
    store = store.map((s, i) => (i === idx ? updated : s));
    persist();
    return structuredClone(updated);
  },

  async remove(id) {
    const exists = store.some((s) => s.id === id);
    if (!exists) throw new Error(`Supplier "${id}" was not found.`);
    store = store.filter((s) => s.id !== id);
    persist();
  },
};
