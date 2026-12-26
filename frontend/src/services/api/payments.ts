import type {
  InvoicePaymentFilters,
  InvoicePaymentSummary,
  Payment,
  PaymentFilters,
  PaymentInput,
  PaymentService,
  PaymentSummary,
} from "../../types";
import { get, post } from "./client";

function toPaymentQs(filters?: PaymentFilters): string {
  if (!filters) return "";
  const params = new URLSearchParams();
  if (filters.query?.trim()) params.set("q", filters.query.trim());
  if (filters.method) params.set("method", filters.method);
  if (filters.invoiceId) params.set("invoiceId", filters.invoiceId);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

function toInvoiceBalanceQs(filters?: InvoicePaymentFilters): string {
  if (!filters) return "";
  const params = new URLSearchParams();
  if (filters.query?.trim()) params.set("q", filters.query.trim());
  if (filters.paymentStatus) params.set("status", filters.paymentStatus);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * REST adapter prepared for future Flask + MySQL endpoints:
 *   GET  /api/payments?q=&method=&invoiceId=
 *   GET  /api/payments/:id
 *   GET  /api/payments/invoice-balances?q=&status=
 *   GET  /api/payments/summary
 *   POST /api/payments
 */
export const apiPaymentService: PaymentService = {
  list: (filters) => get<Payment[]>(`/payments${toPaymentQs(filters)}`),
  getById: (id) => get<Payment>(`/payments/${encodeURIComponent(id)}`),
  listInvoiceBalances: (filters) =>
    get<InvoicePaymentSummary[]>(`/payments/invoice-balances${toInvoiceBalanceQs(filters)}`),
  getSummary: () => get<PaymentSummary>("/payments/summary"),
  record: (input: PaymentInput) =>
    post<{ payment: Payment; invoiceBalance: InvoicePaymentSummary }>("/payments", input),
};
