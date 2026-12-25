import type { GstPercentage, QuotationItemRecord, QuotationRecord } from "../types";

const round2 = (n: number) => Math.round(n * 100) / 100;

function makeQuotation(
  id: string,
  customerId: string,
  date: string,
  validUntil: string,
  rawItems: { productId: string; quantity: number; sellingPrice: number; gstPercent: GstPercentage }[],
  discount: number,
  status: QuotationRecord["status"],
): QuotationRecord {
  const subtotal = round2(rawItems.reduce((s, i) => s + round2(i.quantity * i.sellingPrice), 0));
  const clampedDiscount = Math.min(Math.max(0, round2(discount)), subtotal);
  const taxableAmount = round2(subtotal - clampedDiscount);
  const ratio = subtotal > 0 ? taxableAmount / subtotal : 0;

  const items: QuotationItemRecord[] = rawItems.map((i) => {
    const lineSubtotal = round2(i.quantity * i.sellingPrice);
    const lineGst = round2(lineSubtotal * ratio * (i.gstPercent / 100));
    return {
      productId: i.productId,
      quantity: i.quantity,
      sellingPrice: i.sellingPrice,
      gstPercent: i.gstPercent,
      lineSubtotal,
      lineGst,
      lineTotal: round2(lineSubtotal * ratio + lineGst),
    };
  });

  const gstTotal = round2(items.reduce((s, i) => s + i.lineGst, 0));
  return {
    id,
    customerId,
    date,
    validUntil,
    items,
    subtotal,
    discount: clampedDiscount,
    taxableAmount,
    gstTotal,
    total: round2(taxableAmount + gstTotal),
    status,
    createdAt: date,
    updatedAt: date,
  };
}

export const quotationsMock: QuotationRecord[] = [
  makeQuotation(
    "QT-1001",
    "CUST-1001",
    "2026-12-10",
    "2026-12-25",
    [
      { productId: "PROD-1001", quantity: 5, sellingPrice: 79990, gstPercent: 18 },
      { productId: "PROD-1004", quantity: 5, sellingPrice: 26990, gstPercent: 18 },
    ],
    15000,
    "Accepted",
  ),
  makeQuotation(
    "QT-1002",
    "CUST-1002",
    "2026-12-15",
    "2026-12-30",
    [
      { productId: "PROD-1002", quantity: 2, sellingPrice: 22490, gstPercent: 18 },
      { productId: "PROD-1007", quantity: 10, sellingPrice: 9240, gstPercent: 18 },
    ],
    0,
    "Sent",
  ),
  makeQuotation(
    "QT-1003",
    "CUST-1004",
    "2026-12-18",
    "2027-01-05",
    [
      { productId: "PROD-1003", quantity: 4, sellingPrice: 26800, gstPercent: 18 },
      { productId: "PROD-1005", quantity: 2, sellingPrice: 34900, gstPercent: 28 },
    ],
    5000,
    "Draft",
  ),
  makeQuotation(
    "QT-1004",
    "CUST-1006",
    "2026-12-08",
    "2026-12-22",
    [{ productId: "PROD-1006", quantity: 8, sellingPrice: 9950, gstPercent: 18 }],
    2000,
    "Rejected",
  ),
  makeQuotation(
    "QT-1005",
    "CUST-1005",
    "2026-12-20",
    "2027-01-10",
    [{ productId: "PROD-1001", quantity: 3, sellingPrice: 79990, gstPercent: 18 }],
    0,
    "Sent",
  ),
];
