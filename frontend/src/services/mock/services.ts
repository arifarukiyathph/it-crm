import { serviceRequestsMock } from "../../mocks/services";
import type {
  ServiceRequest,
  ServiceRequestFilters,
  ServiceRequestInput,
  ServiceRequestRecord,
  ServiceRequestService,
} from "../../types";
import { mockCustomerService } from "./customers";

const STORAGE_KEY = "it_crm_mock_services_v1";
const NEXT_ID_KEY = "it_crm_mock_service_next_id_v1";

const round2 = (n: number) => Math.round(n * 100) / 100;

function parseIdNumber(id: string): number {
  const num = Number.parseInt(id.replace(/\D+/g, ""), 10);
  return Number.isFinite(num) ? num : 0;
}

function loadInitialRequests(): ServiceRequestRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ServiceRequestRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to seed data if storage is unavailable or corrupt.
  }
  return structuredClone(serviceRequestsMock);
}

function loadNextIdSeq(items: ServiceRequestRecord[]): number {
  const maxExisting = items.reduce((acc, r) => Math.max(acc, parseIdNumber(r.id)), 1000);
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

let store: ServiceRequestRecord[] = loadInitialRequests();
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
  const existing = new Set(store.map((r) => r.id));
  while (existing.has(`SR-${nextIdSeq}`)) {
    nextIdSeq += 1;
  }
  const id = `SR-${nextIdSeq}`;
  nextIdSeq += 1;
  persistNextId();
  return id;
}

function compareRequestIds(a: ServiceRequest, b: ServiceRequest): number {
  const numA = parseIdNumber(a.id);
  const numB = parseIdNumber(b.id);
  if (numA !== numB) return numA - numB;
  return a.id.localeCompare(b.id);
}

function normalizeInput(input: ServiceRequestInput): ServiceRequestInput {
  return {
    customerId: input.customerId,
    category: input.category,
    description: input.description.trim(),
    priority: input.priority,
    technicianName: input.technicianName.trim(),
    date: input.date.trim(),
    serviceCharge: round2(Number(input.serviceCharge)),
    status: input.status,
  };
}

async function resolveRequests(records: ServiceRequestRecord[]): Promise<ServiceRequest[]> {
  const customers = await mockCustomerService.list();
  const byId = new Map(customers.map((c) => [c.id, c]));

  return records
    .map((record) => {
      const customer = byId.get(record.customerId);
      return {
        ...record,
        customerName: customer?.name ?? "Deleted customer",
        customerExists: Boolean(customer),
      };
    })
    .sort(compareRequestIds);
}

function applyFilters(items: ServiceRequest[], filters?: ServiceRequestFilters): ServiceRequest[] {
  if (!filters) return items;
  const q = filters.query?.trim().toLowerCase() ?? "";

  return items.filter((r) => {
    if (filters.customerId && r.customerId !== filters.customerId) return false;
    if (filters.category && r.category !== filters.category) return false;
    if (filters.priority && r.priority !== filters.priority) return false;
    if (filters.status && r.status !== filters.status) return false;
    if (!q) return true;

    const haystack = `${r.id} ${r.customerId} ${r.customerName} ${r.category} ${r.description} ${r.priority} ${r.technicianName} ${r.date} ${r.status}`.toLowerCase();
    return haystack.includes(q);
  });
}

export const mockServiceRequestService: ServiceRequestService = {
  async list(filters) {
    const resolved = await resolveRequests(store);
    return structuredClone(applyFilters(resolved, filters));
  },

  async getById(id) {
    const found = store.find((r) => r.id === id);
    if (!found) throw new Error(`Service request "${id}" was not found.`);
    const [resolved] = await resolveRequests([found]);
    return structuredClone(resolved);
  },

  async create(rawInput) {
    const input = normalizeInput(rawInput);
    await mockCustomerService.getById(input.customerId);
    if (!Number.isFinite(input.serviceCharge) || input.serviceCharge < 0) {
      throw new Error("Service charge must be a valid non-negative amount.");
    }
    const now = todayIso();
    const record: ServiceRequestRecord = {
      id: nextId(),
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    store = [...store, record];
    persist();
    const [resolved] = await resolveRequests([record]);
    return structuredClone(resolved);
  },

  async update(id, rawInput) {
    const idx = store.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error(`Service request "${id}" was not found.`);
    const input = normalizeInput(rawInput);
    await mockCustomerService.getById(input.customerId);
    if (!Number.isFinite(input.serviceCharge) || input.serviceCharge < 0) {
      throw new Error("Service charge must be a valid non-negative amount.");
    }
    const updated: ServiceRequestRecord = {
      ...store[idx],
      ...input,
      updatedAt: todayIso(),
    };
    store = store.map((r, i) => (i === idx ? updated : r));
    persist();
    const [resolved] = await resolveRequests([updated]);
    return structuredClone(resolved);
  },

  async remove(id) {
    const exists = store.some((r) => r.id === id);
    if (!exists) throw new Error(`Service request "${id}" was not found.`);
    store = store.filter((r) => r.id !== id);
    persist();
  },
};
