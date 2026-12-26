import type { Invoice, InvoiceItem } from "../types";

const round2 = (n: number) => Math.round(n * 100) / 100;

function makeInvoice(
  id: string,
  saleId: string,
  date: string,
  customer: {
    customerId: string;
    customerName: string;
    customerCompany: string;
    customerPhone: string;
    customerEmail: string;
    customerAddress: string;
    customerGst: string;
  },
  rawItems: {
    productId: string;
    productName: string;
    productCode: string;
    quantity: number;
    sellingPrice: number;
    gstPercent: InvoiceItem["gstPercent"];
  }[],
  discount: number,
): Invoice {
  const subtotal = round2(rawItems.reduce((s, i) => s + round2(i.quantity * i.sellingPrice), 0));
  const clampedDiscount = Math.min(Math.max(0, round2(discount)), subtotal);
  const taxableAmount = round2(subtotal - clampedDiscount);
  const ratio = subtotal > 0 ? taxableAmount / subtotal : 0;

  const items: InvoiceItem[] = rawItems.map((i) => {
    const lineSubtotal = round2(i.quantity * i.sellingPrice);
    const lineGst = round2(lineSubtotal * ratio * (i.gstPercent / 100));
    return {
      ...i,
      lineSubtotal,
      lineGst,
      lineTotal: round2(lineSubtotal * ratio + lineGst),
    };
  });

  const gstTotal = round2(items.reduce((s, i) => s + i.lineGst, 0));
  return {
    id,
    saleId,
    date,
    ...customer,
    items,
    subtotal,
    discount: clampedDiscount,
    taxableAmount,
    gstTotal,
    total: round2(taxableAmount + gstTotal),
    createdAt: date,
  };
}

export const invoicesMock: Invoice[] = [
  makeInvoice(
    "INV-1001",
    "SALE-1001",
    "2026-07-18",
    {
      customerId: "CUST-1001",
      customerName: "Apex Systems",
      customerCompany: "Apex Systems Pvt. Ltd.",
      customerPhone: "+91 98201 44510",
      customerEmail: "rajesh.k@apexsystems.in",
      customerAddress: "402, Tech Park One, Yerwada, Pune, Maharashtra 411006",
      customerGst: "27AABCA1234F1Z5",
    },
    [
      {
        productId: "PROD-1001",
        productName: "Dell Latitude 5440 Laptop",
        productCode: "DEL-LAT-5440",
        quantity: 2,
        sellingPrice: 79990,
        gstPercent: 18,
      },
    ],
    0,
  ),
  makeInvoice(
    "INV-1002",
    "SALE-1002",
    "2026-08-22",
    {
      customerId: "CUST-1002",
      customerName: "BrightPath Logistics",
      customerCompany: "BrightPath Logistics LLP",
      customerPhone: "+91 98450 77823",
      customerEmail: "meera@brightpathlogistics.in",
      customerAddress: "18, 2nd Floor, Indiranagar 100 Feet Rd, Bengaluru, Karnataka 560038",
      customerGst: "29BBCPB5678G1Z2",
    },
    [
      {
        productId: "PROD-1004",
        productName: "LG 27-inch IPS 4K Monitor",
        productCode: "LG-27UL500",
        quantity: 3,
        sellingPrice: 26990,
        gstPercent: 18,
      },
      {
        productId: "PROD-1006",
        productName: "Samsung 990 Pro 1TB NVMe SSD",
        productCode: "SAM-990PRO-1TB",
        quantity: 5,
        sellingPrice: 9950,
        gstPercent: 18,
      },
    ],
    2000,
  ),
  makeInvoice(
    "INV-1003",
    "SALE-1003",
    "2026-09-14",
    {
      customerId: "CUST-1004",
      customerName: "State Education Board IT Cell",
      customerCompany: "Maharashtra State Education Board",
      customerPhone: "+91 20 2567 8900",
      customerEmail: "itcell@mahaeduboard.gov.in",
      customerAddress: "Bhamburda, Shivajinagar, Pune, Maharashtra 411004",
      customerGst: "27AAAGM9012H1Z8",
    },
    [
      {
        productId: "PROD-1005",
        productName: "APC Smart-UPS 1500VA",
        productCode: "APC-SMT1500I",
        quantity: 2,
        sellingPrice: 34900,
        gstPercent: 28,
      },
    ],
    0,
  ),
  makeInvoice(
    "INV-1004",
    "SALE-1004",
    "2026-10-19",
    {
      customerId: "CUST-1006",
      customerName: "MedCore Diagnostics",
      customerCompany: "MedCore Diagnostics India Ltd.",
      customerPhone: "+91 98250 11229",
      customerEmail: "s.patel@medcorediag.in",
      customerAddress: "7th Floor, Mondeal Heights, SG Highway, Ahmedabad, Gujarat 380015",
      customerGst: "24AABCM7890L1Z4",
    },
    [
      {
        productId: "PROD-1001",
        productName: "Dell Latitude 5440 Laptop",
        productCode: "DEL-LAT-5440",
        quantity: 3,
        sellingPrice: 79990,
        gstPercent: 18,
      },
    ],
    5000,
  ),
];
