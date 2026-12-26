import { invoicesMock } from "../../mocks/invoices";
import type { Invoice, InvoiceFilters, InvoiceService } from "../../types";
import { mockCustomerService } from "./customers";
import { mockSaleService } from "./sales";
import { mockSettingsService } from "./settings";

const STORAGE_KEY = "it_crm_mock_invoices_v1";
const NEXT_ID_KEY = "it_crm_mock_invoice_next_id_v1";

function parseIdNumber(id: string): number {
  const match = id.match(/(\d+)$/);
  const num = match ? Number.parseInt(match[1], 10) : 0;
  return Number.isFinite(num) ? num : 0;
}

function loadInitialInvoices(): Invoice[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Invoice[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to seed data if storage is unavailable or corrupt.
  }
  return structuredClone(invoicesMock);
}

function loadNextIdSeq(items: Invoice[]): number {
  const maxExisting = items.reduce((acc, inv) => Math.max(acc, parseIdNumber(inv.id)), 1000);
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

let store: Invoice[] = loadInitialInvoices();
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

function nextInvoiceNumber(prefix: string): string {
  const existing = new Set(store.map((inv) => inv.id));
  while (existing.has(`${prefix}${nextIdSeq}`)) {
    nextIdSeq += 1;
  }
  const id = `${prefix}${nextIdSeq}`;
  nextIdSeq += 1;
  persistNextId();
  return id;
}

function compareInvoiceIds(a: Invoice, b: Invoice): number {
  const numA = parseIdNumber(a.id);
  const numB = parseIdNumber(b.id);
  if (numA !== numB) return numA - numB;
  return a.id.localeCompare(b.id);
}

function applyFilters(items: Invoice[], filters?: InvoiceFilters): Invoice[] {
  if (!filters) return [...items].sort(compareInvoiceIds);
  const q = filters.query?.trim().toLowerCase() ?? "";

  return items
    .filter((inv) => {
      if (filters.customerId && inv.customerId !== filters.customerId) return false;
      if (filters.gst === "registered" && !inv.customerGst) return false;
      if (filters.gst === "unregistered" && inv.customerGst) return false;
      if (!q) return true;

      const itemText = inv.items.map((i) => `${i.productId} ${i.productName} ${i.productCode}`).join(" ");
      const haystack = `${inv.id} ${inv.saleId} ${inv.customerId} ${inv.customerName} ${inv.customerCompany} ${inv.customerGst} ${inv.date} ${itemText}`.toLowerCase();
      return haystack.includes(q);
    })
    .sort(compareInvoiceIds);
}

export const mockInvoiceService: InvoiceService = {
  async list(filters) {
    return structuredClone(applyFilters(store, filters));
  },

  async getById(id) {
    const found = store.find((inv) => inv.id === id);
    if (!found) throw new Error(`Invoice "${id}" was not found.`);
    return structuredClone(found);
  },

  async createFromSale(saleId) {
    const sale = await mockSaleService.getById(saleId);
    if (sale.status !== "Completed") {
      throw new Error(`Only Completed sales can be invoiced ("${saleId}" is ${sale.status}).`);
    }

    const existing = store.find((inv) => inv.saleId === saleId);
    if (existing) {
      throw new Error(`Sale "${saleId}" already has an invoice ("${existing.id}").`);
    }

    const [customer, settings] = await Promise.all([
      mockCustomerService.getById(sale.customerId),
      mockSettingsService.get(),
    ]);

    const invoice: Invoice = {
      id: nextInvoiceNumber(settings.invoicePrefix || "INV-"),
      saleId: sale.id,
      date: sale.date,
      customerId: customer.id,
      customerName: customer.name,
      customerCompany: customer.companyName,
      customerPhone: customer.phone,
      customerEmail: customer.email,
      customerAddress: customer.address,
      customerGst: customer.gstNumber,
      items: sale.items.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        productCode: item.productCode,
        quantity: item.quantity,
        sellingPrice: item.sellingPrice,
        gstPercent: item.gstPercent,
        lineSubtotal: item.lineSubtotal,
        lineGst: item.lineGst,
        lineTotal: item.lineTotal,
      })),
      subtotal: sale.subtotal,
      discount: sale.discount,
      taxableAmount: sale.taxableAmount,
      gstTotal: sale.gstTotal,
      total: sale.total,
      createdAt: todayIso(),
    };

    store = [...store, invoice];
    persist();
    return structuredClone(invoice);
  },
};
