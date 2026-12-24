const item = (label: string) => ({ label, path: "/" + label.toLowerCase().replace(/[^a-z]+/g, "-") });

export const navGroups = [
  { title: "Relationships", items: ["Customers", "Suppliers", "Employees"].map(item) },
  { title: "Stock", items: ["Products", "Inventory", "Purchases"].map(item) },
  { title: "Sales and billing", items: ["Quotations", "Sales", "Invoices", "Payments"].map(item) },
  { title: "After-sales", items: ["Services", "AMC", "Warranty"].map(item) },
  { title: "Insights", items: ["Reports", "Settings"].map(item) },
];
export const modules = navGroups.flatMap((g) => g.items);
