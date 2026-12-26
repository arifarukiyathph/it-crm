export const paymentMethods = ["Cash", "UPI", "Card", "Bank transfer"] as const;
export type PaymentMethod = (typeof paymentMethods)[number];

export const invoicePaymentStatuses = ["Unpaid", "Partially paid", "Paid"] as const;
export type InvoicePaymentStatus = (typeof invoicePaymentStatuses)[number];

export interface PaymentRecord {
  id: string;
  invoiceId: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  referenceNote: string;
  createdAt: string;
}

export interface Payment extends PaymentRecord {
  customerId: string;
  customerName: string;
  invoiceDate: string;
  invoiceTotal: number;
  invoicePaidAmount: number;
  invoiceBalanceAmount: number;
  invoicePaymentStatus: InvoicePaymentStatus;
}

export interface PaymentInput {
  invoiceId: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  referenceNote: string;
}

export interface InvoicePaymentSummary {
  id: string; // matches invoiceId for DataTable
  invoiceId: string;
  saleId: string;
  date: string;
  customerId: string;
  customerName: string;
  customerGst: string;
  invoiceTotal: number;
  paidAmount: number;
  balanceAmount: number;
  paymentCount: number;
  paymentStatus: InvoicePaymentStatus;
}

export interface PaymentSummary {
  totalCollected: number;
  totalOutstanding: number;
  unpaidInvoices: number;
  partiallyPaidInvoices: number;
  paidInvoices: number;
  totalPayments: number;
}

export interface PaymentFilters {
  query?: string;
  method?: PaymentMethod | "";
  invoiceId?: string;
}

export interface InvoicePaymentFilters {
  query?: string;
  paymentStatus?: InvoicePaymentStatus | "";
}

export interface PaymentService {
  list(filters?: PaymentFilters): Promise<Payment[]>;
  getById(id: string): Promise<Payment>;
  listInvoiceBalances(filters?: InvoicePaymentFilters): Promise<InvoicePaymentSummary[]>;
  getSummary(): Promise<PaymentSummary>;
  record(input: PaymentInput): Promise<{ payment: Payment; invoiceBalance: InvoicePaymentSummary }>;
}
