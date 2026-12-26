import { paymentsMock } from "../../mocks/payments";
import type {
  Invoice,
  InvoicePaymentFilters,
  InvoicePaymentStatus,
  InvoicePaymentSummary,
  Payment,
  PaymentFilters,
  PaymentInput,
  PaymentRecord,
  PaymentService,
  PaymentSummary,
} from "../../types";
import { mockInvoiceService } from "./invoices";

const STORAGE_KEY = "it_crm_mock_payments_v1";
const NEXT_ID_KEY = "it_crm_mock_payment_next_id_v1";

const round2 = (n: number) => Math.round(n * 100) / 100;

function parseIdNumber(id: string): number {
  const num = Number.parseInt(id.replace(/\D+/g, ""), 10);
  return Number.isFinite(num) ? num : 0;
}

function loadInitialPayments(): PaymentRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PaymentRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall back to seed data if storage is unavailable or corrupt.
  }
  return structuredClone(paymentsMock);
}

function loadNextIdSeq(items: PaymentRecord[]): number {
  const maxExisting = items.reduce((acc, p) => Math.max(acc, parseIdNumber(p.id)), 1000);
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

let store: PaymentRecord[] = loadInitialPayments();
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

function nextId(): string {
  const existing = new Set(store.map((p) => p.id));
  while (existing.has(`PAY-${nextIdSeq}`)) {
    nextIdSeq += 1;
  }
  const id = `PAY-${nextIdSeq}`;
  nextIdSeq += 1;
  persistNextId();
  return id;
}

function deriveStatus(paidAmount: number, balanceAmount: number): InvoicePaymentStatus {
  if (paidAmount <= 0) return "Unpaid";
  if (balanceAmount <= 0.005) return "Paid";
  return "Partially paid";
}

function buildInvoiceBalance(invoice: Invoice, records: PaymentRecord[]): InvoicePaymentSummary {
  const matching = records.filter((p) => p.invoiceId === invoice.id);
  const paidAmount = round2(matching.reduce((sum, p) => sum + p.amount, 0));
  const rawBalance = round2(invoice.total - paidAmount);
  const balanceAmount = rawBalance <= 0.005 ? 0 : rawBalance;

  return {
    id: invoice.id,
    invoiceId: invoice.id,
    saleId: invoice.saleId,
    date: invoice.date,
    customerId: invoice.customerId,
    customerName: invoice.customerName,
    customerGst: invoice.customerGst,
    invoiceTotal: invoice.total,
    paidAmount,
    balanceAmount,
    paymentCount: matching.length,
    paymentStatus: deriveStatus(paidAmount, balanceAmount),
  };
}

async function computeAllInvoiceBalances(): Promise<InvoicePaymentSummary[]> {
  const invoices = await mockInvoiceService.list();
  return invoices
    .map((inv) => buildInvoiceBalance(inv, store))
    .sort((a, b) => parseIdNumber(a.invoiceId) - parseIdNumber(b.invoiceId));
}

async function resolvePayments(records: PaymentRecord[]): Promise<Payment[]> {
  const balances = await computeAllInvoiceBalances();
  const byInvoiceId = new Map(balances.map((b) => [b.invoiceId, b]));

  return records
    .map((record) => {
      const bal = byInvoiceId.get(record.invoiceId);
      return {
        ...record,
        customerId: bal?.customerId ?? "",
        customerName: bal?.customerName ?? "Unknown customer",
        invoiceDate: bal?.date ?? "",
        invoiceTotal: bal?.invoiceTotal ?? 0,
        invoicePaidAmount: bal?.paidAmount ?? record.amount,
        invoiceBalanceAmount: bal?.balanceAmount ?? 0,
        invoicePaymentStatus: bal?.paymentStatus ?? "Paid",
      };
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      if (a.createdAt !== b.createdAt) return b.createdAt.localeCompare(a.createdAt);
      return parseIdNumber(b.id) - parseIdNumber(a.id);
    });
}

function applyPaymentFilters(items: Payment[], filters?: PaymentFilters): Payment[] {
  if (!filters) return items;
  const q = filters.query?.trim().toLowerCase() ?? "";

  return items.filter((p) => {
    if (filters.method && p.method !== filters.method) return false;
    if (filters.invoiceId && p.invoiceId !== filters.invoiceId) return false;
    if (!q) return true;
    const haystack = `${p.id} ${p.invoiceId} ${p.customerId} ${p.customerName} ${p.method} ${p.referenceNote} ${p.date}`.toLowerCase();
    return haystack.includes(q);
  });
}

function applyInvoiceFilters(
  items: InvoicePaymentSummary[],
  filters?: InvoicePaymentFilters,
): InvoicePaymentSummary[] {
  if (!filters) return items;
  const q = filters.query?.trim().toLowerCase() ?? "";

  return items.filter((inv) => {
    if (filters.paymentStatus && inv.paymentStatus !== filters.paymentStatus) return false;
    if (!q) return true;
    const haystack = `${inv.invoiceId} ${inv.saleId} ${inv.customerId} ${inv.customerName} ${inv.customerGst} ${inv.date} ${inv.paymentStatus}`.toLowerCase();
    return haystack.includes(q);
  });
}

export const mockPaymentService: PaymentService = {
  async list(filters) {
    const resolved = await resolvePayments(store);
    return structuredClone(applyPaymentFilters(resolved, filters));
  },

  async getById(id) {
    const found = store.find((p) => p.id === id);
    if (!found) throw new Error(`Payment "${id}" was not found.`);
    const [resolved] = await resolvePayments([found]);
    return structuredClone(resolved);
  },

  async listInvoiceBalances(filters) {
    const balances = await computeAllInvoiceBalances();
    return structuredClone(applyInvoiceFilters(balances, filters));
  },

  async getSummary(): Promise<PaymentSummary> {
    const balances = await computeAllInvoiceBalances();
    return {
      totalCollected: round2(store.reduce((sum, p) => sum + p.amount, 0)),
      totalOutstanding: round2(balances.reduce((sum, b) => sum + b.balanceAmount, 0)),
      unpaidInvoices: balances.filter((b) => b.paymentStatus === "Unpaid").length,
      partiallyPaidInvoices: balances.filter((b) => b.paymentStatus === "Partially paid").length,
      paidInvoices: balances.filter((b) => b.paymentStatus === "Paid").length,
      totalPayments: store.length,
    };
  },

  async record(input: PaymentInput) {
    const invoice = await mockInvoiceService.getById(input.invoiceId);
    const currentBalance = buildInvoiceBalance(invoice, store);

    if (currentBalance.balanceAmount <= 0) {
      throw new Error(`Invoice "${invoice.id}" is already Paid in full.`);
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      throw new Error("Select a valid payment date.");
    }

    const amount = round2(Number(input.amount));
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Payment amount must be greater than zero.");
    }
    if (amount > currentBalance.balanceAmount + 0.005) {
      throw new Error(
        `Payment amount exceeds the remaining balance of ₹${currentBalance.balanceAmount.toFixed(2)} for "${invoice.id}".`,
      );
    }

    const referenceNote = input.referenceNote.trim();
    if (referenceNote.length < 2) {
      throw new Error("Reference note is required (at least 2 characters).");
    }

    const clampedAmount =
      Math.abs(amount - currentBalance.balanceAmount) <= 0.005
        ? currentBalance.balanceAmount
        : amount;

    const record: PaymentRecord = {
      id: nextId(),
      invoiceId: invoice.id,
      date: input.date,
      amount: clampedAmount,
      method: input.method,
      referenceNote,
      createdAt: new Date().toISOString(),
    };

    store = [record, ...store];
    persist();

    const [payment] = await resolvePayments([record]);
    const invoiceBalance = buildInvoiceBalance(invoice, store);
    return structuredClone({ payment, invoiceBalance });
  },
};
