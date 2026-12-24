import { customersMock } from "../../mocks/customers";
import type { Customer, CustomerFilters, CustomerInput, CustomerService } from "../../types";

const STORAGE_KEY = "it_crm_mock_customers_v1";
const NEXT_ID_KEY = "it_crm_mock_customer_next_id_v1";

function parseIdNumber(id: string): number {
  const num = Number.parseInt(id.replace(/\D+/g, ""), 10);
  return Number.isFinite(num) ? num : 0;
}

function loadInitialCustomers(): Customer[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Customer[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to in-memory seed data if storage is unavailable or corrupt.
  }
  return structuredClone(customersMock);
}

function loadNextIdSeq(items: Customer[]): number {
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

let store: Customer[] = loadInitialCustomers();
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
  const existing = new Set(store.map((c) => c.id));
  while (existing.has(`CUST-${nextIdSeq}`)) {
    nextIdSeq += 1;
  }
  const id = `CUST-${nextIdSeq}`;
  nextIdSeq += 1;
  persistNextId();
  return id;
}

function normalizeInput(input: CustomerInput): CustomerInput {
  return {
    name: input.name.trim(),
    type: input.type,
    companyName: input.companyName.trim(),
    contactPerson: input.contactPerson.trim(),
    phone: input.phone.trim(),
    email: input.email.trim().toLowerCase(),
    address: input.address.trim(),
    gstNumber: input.gstNumber.trim().toUpperCase(),
    status: input.status,
  };
}

function assertUnique(input: CustomerInput, excludeId?: string) {
  const duplicateEmail = store.find(
    (c) => c.id !== excludeId && c.email.toLowerCase() === input.email.toLowerCase(),
  );
  if (duplicateEmail) {
    throw new Error(`A customer with email "${input.email}" already exists (${duplicateEmail.name}).`);
  }

  if (input.gstNumber) {
    const duplicateGst = store.find(
      (c) => c.id !== excludeId && c.gstNumber && c.gstNumber.toUpperCase() === input.gstNumber.toUpperCase(),
    );
    if (duplicateGst) {
      throw new Error(`A customer with GST number "${input.gstNumber}" already exists (${duplicateGst.name}).`);
    }
  }
}

function applyFilters(items: Customer[], filters?: CustomerFilters): Customer[] {
  if (!filters) return items;
  const q = filters.query?.trim().toLowerCase() ?? "";

  return items.filter((c) => {
    if (filters.type && c.type !== filters.type) return false;
    if (filters.status && c.status !== filters.status) return false;
    if (filters.gst === "registered" && !c.gstNumber) return false;
    if (filters.gst === "unregistered" && c.gstNumber) return false;
    if (!q) return true;

    const haystack = [
      c.id,
      c.name,
      c.companyName,
      c.contactPerson,
      c.phone,
      c.email,
      c.address,
      c.gstNumber,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(q);
  });
}

export const mockCustomerService: CustomerService = {
  async list(filters) {
    return structuredClone(applyFilters(store, filters));
  },

  async getById(id) {
    const found = store.find((c) => c.id === id);
    if (!found) throw new Error(`Customer "${id}" was not found.`);
    return structuredClone(found);
  },

  async create(rawInput) {
    const input = normalizeInput(rawInput);
    assertUnique(input);
    const now = todayIso();
    const created: Customer = {
      id: nextId(),
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    store = [created, ...store];
    persist();
    return structuredClone(created);
  },

  async update(id, rawInput) {
    const idx = store.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error(`Customer "${id}" was not found.`);
    const input = normalizeInput(rawInput);
    assertUnique(input, id);
    const updated: Customer = {
      ...store[idx],
      ...input,
      updatedAt: todayIso(),
    };
    store = store.map((c, i) => (i === idx ? updated : c));
    persist();
    return structuredClone(updated);
  },

  async remove(id) {
    const exists = store.some((c) => c.id === id);
    if (!exists) throw new Error(`Customer "${id}" was not found.`);
    store = store.filter((c) => c.id !== id);
    persist();
  },
};
