import type { GstPercentage, SaleItemRecord, SaleRecord } from "../types";

const round2 = (n: number) => Math.round(n * 100) / 100;

function makeSale(
  id: string,
  customerId: string,
  date: string,
  rawItems: { productId: string; quantity: number; sellingPrice: number; gstPercent: GstPercentage }[],
  discount: number,
  status: SaleRecord["status"],
  stockApplied: boolean,
): SaleRecord {
  const subtotal = round2(rawItems.reduce((s, i) => s + round2(i.quantity * i.sellingPrice), 0));
  const clampedDiscount = Math.min(Math.max(0, round2(discount)), subtotal);
  const taxableAmount = round2(subtotal - clampedDiscount);
  const ratio = subtotal > 0 ? taxableAmount / subtotal : 0;

  const items: SaleItemRecord[] = rawItems.map((i) => {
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
    items,
    subtotal,
    discount: clampedDiscount,
    taxableAmount,
    gstTotal,
    total: round2(taxableAmount + gstTotal),
    status,
    stockApplied,
    stockAppliedAt: stockApplied ? `${date}T12:00:00.000Z` : undefined,
    createdAt: date,
    updatedAt: date,
  };
}

export const salesMock: SaleRecord[] = [
  makeSale(
    "SALE-1001",
    "CUST-1001",
    "2026-07-18",
    [{ productId: "PROD-1001", quantity: 2, sellingPrice: 79990, gstPercent: 18 }],
    0,
    "Completed",
    true,
  ),
  makeSale(
    "SALE-1002",
    "CUST-1002",
    "2026-08-22",
    [
      { productId: "PROD-1004", quantity: 3, sellingPrice: 26990, gstPercent: 18 },
      { productId: "PROD-1006", quantity: 5, sellingPrice: 9950, gstPercent: 18 },
    ],
    2000,
    "Completed",
    true,
  ),
  makeSale(
    "SALE-1003",
    "CUST-1004",
    "2026-09-14",
    [{ productId: "PROD-1005", quantity: 2, sellingPrice: 34900, gstPercent: 28 }],
    0,
    "Completed",
    true,
  ),
  makeSale(
    "SALE-1004",
    "CUST-1006",
    "2026-10-19",
    [{ productId: "PROD-1001", quantity: 3, sellingPrice: 79990, gstPercent: 18 }],
    5000,
    "Completed",
    true,
  ),
  makeSale(
    "SALE-1005",
    "CUST-1002",
    "2026-11-11",
    [
      { productId: "PROD-1002", quantity: 3, sellingPrice: 22490, gstPercent: 18 },
      { productId: "PROD-1007", quantity: 6, sellingPrice: 9240, gstPercent: 18 },
    ],
    0,
    "Completed",
    true,
  ),
  makeSale(
    "SALE-1006",
    "CUST-1005",
    "2026-12-16",
    [{ productId: "PROD-1006", quantity: 4, sellingPrice: 9950, gstPercent: 18 }],
    0,
    "Completed",
    true,
  ),
  makeSale(
    "SALE-1007",
    "CUST-1004",
    "2026-12-23",
    [{ productId: "PROD-1004", quantity: 2, sellingPrice: 26990, gstPercent: 18 }],
    0,
    "Pending",
    false,
  ),
  makeSale(
    "SALE-1008",
    "CUST-1006",
    "2026-12-24",
    [{ productId: "PROD-1003", quantity: 2, sellingPrice: 26800, gstPercent: 18 }],
    0,
    "Pending",
    false,
  ),
  makeSale(
    "SALE-1009",
    "CUST-1005",
    "2026-12-12",
    [{ productId: "PROD-1002", quantity: 1, sellingPrice: 22490, gstPercent: 18 }],
    0,
    "Cancelled",
    false,
  ),
];
