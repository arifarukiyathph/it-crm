import type { PaymentRecord } from "../types";

export const paymentsMock: PaymentRecord[] = [
  {
    id: "PAY-1001",
    invoiceId: "INV-1001",
    date: "2026-07-20",
    amount: 188776.4,
    method: "Bank transfer",
    referenceNote: "NEFT-20260720-001 (Full settlement)",
    createdAt: "2026-07-20T11:30:00.000Z",
  },
  {
    id: "PAY-1002",
    invoiceId: "INV-1002",
    date: "2026-08-25",
    amount: 100000,
    method: "UPI",
    referenceNote: "UPI/6238194021 (Advance part payment)",
    createdAt: "2026-08-25T15:10:00.000Z",
  },
  {
    id: "PAY-1003",
    invoiceId: "INV-1003",
    date: "2026-09-20",
    amount: 40000,
    method: "Bank transfer",
    referenceNote: "RTGS-EDB-9012 (First tranche)",
    createdAt: "2026-09-20T10:45:00.000Z",
  },
];
