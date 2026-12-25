import type { PurchaseItemRecord, PurchaseRecord } from "../types";

const round2 = (n: number) => Math.round(n * 100) / 100;

function line(
  productId: string,
  quantity: number,
  purchasePrice: number,
  gstPercent: PurchaseItemRecord["gstPercent"],
): PurchaseItemRecord {
  const lineSubtotal = round2(quantity * purchasePrice);
  const lineGst = round2((lineSubtotal * gstPercent) / 100);
  return {
    productId,
    quantity,
    purchasePrice,
    gstPercent,
    lineSubtotal,
    lineGst,
    lineTotal: round2(lineSubtotal + lineGst),
  };
}

function po(
  id: string,
  supplierId: string,
  date: string,
  items: PurchaseItemRecord[],
  status: PurchaseRecord["status"],
  stockApplied: boolean,
  updatedAt: string,
): PurchaseRecord {
  const subtotal = round2(items.reduce((s, i) => s + i.lineSubtotal, 0));
  const gstTotal = round2(items.reduce((s, i) => s + i.lineGst, 0));
  return {
    id,
    supplierId,
    date,
    items,
    subtotal,
    gstTotal,
    total: round2(subtotal + gstTotal),
    status,
    stockApplied,
    stockAppliedAt: stockApplied ? `${date}T10:00:00.000Z` : undefined,
    createdAt: date,
    updatedAt,
  };
}

export const purchasesMock: PurchaseRecord[] = [
  po(
    "PO-1001",
    "SUP-1001",
    "2026-12-05",
    [line("PROD-1001", 18, 68500, 18)],
    "Received",
    true,
    "2026-12-05",
  ),
  po(
    "PO-1002",
    "SUP-1002",
    "2026-12-08",
    [line("PROD-1002", 6, 18200, 18)],
    "Received",
    true,
    "2026-12-08",
  ),
  po(
    "PO-1003",
    "SUP-1004",
    "2026-12-10",
    [line("PROD-1005", 5, 29500, 28)],
    "Received",
    true,
    "2026-12-10",
  ),
  po(
    "PO-1004",
    "SUP-1001",
    "2026-12-22",
    [line("PROD-1003", 6, 21500, 18), line("PROD-1008", 10, 4600, 18)],
    "Ordered",
    false,
    "2026-12-22",
  ),
  po(
    "PO-1005",
    "SUP-1003",
    "2026-12-17",
    [line("PROD-1006", 10, 8200, 18)],
    "Ordered",
    false,
    "2026-12-17",
  ),
  po(
    "PO-1006",
    "SUP-1005",
    "2026-12-12",
    [line("PROD-1004", 4, 22000, 18)],
    "Cancelled",
    false,
    "2026-12-14",
  ),
];
