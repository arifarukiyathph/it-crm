import { employeesMock } from "../../mocks/employees";
import type { Employee, EmployeeFilters, EmployeeInput, EmployeeService } from "../../types";
import { mockServiceRequestService } from "./services";

const STORAGE_KEY = "it_crm_mock_employees_v1";
const NEXT_ID_KEY = "it_crm_mock_employee_next_id_v1";

function parseIdNumber(id: string): number {
  const num = Number.parseInt(id.replace(/\D+/g, ""), 10);
  return Number.isFinite(num) ? num : 0;
}

function loadInitialEmployees(): Employee[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Employee[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to seed data if storage is unavailable or corrupt.
  }
  return structuredClone(employeesMock);
}

function loadNextIdSeq(items: Employee[]): number {
  const maxExisting = items.reduce((acc, e) => Math.max(acc, parseIdNumber(e.id)), 1000);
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

let store: Employee[] = loadInitialEmployees();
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

function nextId(): string {
  const existing = new Set(store.map((e) => e.id));
  while (existing.has(`EMP-${nextIdSeq}`)) {
    nextIdSeq += 1;
  }
  const id = `EMP-${nextIdSeq}`;
  nextIdSeq += 1;
  persistNextId();
  return id;
}

function normalizeInput(input: EmployeeInput): EmployeeInput {
  return {
    name: input.name.trim(),
    role: input.role.trim(),
    department: input.department,
    phone: input.phone.trim(),
    email: input.email.trim().toLowerCase(),
    joiningDate: input.joiningDate.trim(),
    status: input.status,
  };
}

function assertUniqueEmail(input: EmployeeInput, excludeId?: string) {
  const duplicate = store.find(
    (e) => e.id !== excludeId && e.email.toLowerCase() === input.email.toLowerCase(),
  );
  if (duplicate) {
    throw new Error(`An employee with email "${input.email}" already exists (${duplicate.name}).`);
  }
}

function compareEmployeeIds(a: Employee, b: Employee): number {
  const numA = parseIdNumber(a.id);
  const numB = parseIdNumber(b.id);
  if (numA !== numB) return numA - numB;
  return a.id.localeCompare(b.id);
}

function applyFilters(items: Employee[], filters?: EmployeeFilters): Employee[] {
  if (!filters) return [...items].sort(compareEmployeeIds);
  const q = filters.query?.trim().toLowerCase() ?? "";

  return items
    .filter((e) => {
      if (filters.department && e.department !== filters.department) return false;
      if (filters.status && e.status !== filters.status) return false;
      if (!q) return true;
      const haystack = `${e.id} ${e.name} ${e.role} ${e.department} ${e.phone} ${e.email} ${e.joiningDate}`.toLowerCase();
      return haystack.includes(q);
    })
    .sort(compareEmployeeIds);
}

export const mockEmployeeService: EmployeeService = {
  async list(filters) {
    return structuredClone(applyFilters(store, filters));
  },

  async getById(id) {
    const found = store.find((e) => e.id === id);
    if (!found) throw new Error(`Employee "${id}" was not found.`);
    return structuredClone(found);
  },

  async create(rawInput) {
    const input = normalizeInput(rawInput);
    assertUniqueEmail(input);
    const now = todayIso();
    const created: Employee = {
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
    const idx = store.findIndex((e) => e.id === id);
    if (idx === -1) throw new Error(`Employee "${id}" was not found.`);
    const input = normalizeInput(rawInput);
    assertUniqueEmail(input, id);
    const updated: Employee = {
      ...store[idx],
      ...input,
      updatedAt: todayIso(),
    };
    store = store.map((e, i) => (i === idx ? updated : e));
    persist();
    return structuredClone(updated);
  },

  async remove(id) {
    const employee = store.find((e) => e.id === id);
    if (!employee) throw new Error(`Employee "${id}" was not found.`);

    const requests = await mockServiceRequestService.list();
    const assigned = requests.filter(
      (r) => r.technicianName.trim().toLowerCase() === employee.name.trim().toLowerCase(),
    );
    if (assigned.length > 0) {
      const ids = assigned.map((r) => r.id).join(", ");
      throw new Error(
        `Cannot delete "${employee.name}" (${employee.id}) because ${assigned.length} service request(s) are assigned to them (${ids}).`,
      );
    }

    store = store.filter((e) => e.id !== id);
    persist();
  },
};
