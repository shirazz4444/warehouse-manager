// the six reports: which ones filter by date, and which numbers go in the summary strip above the table
export type ReportSlug =
  | "inventory-valuation"
  | "low-stock"
  | "warehouse-stock"
  | "product-sales"
  | "supplier-purchases"
  | "monthly";

type SummaryField = { key: string; label: string; money?: boolean };

export type ReportConfig = {
  slug: ReportSlug;
  label: string;
  description: string;
  kind: "stock" | "period"; // stock reports show the current state; period reports cover a date range
  summary: SummaryField[];
};

export const REPORTS: ReportConfig[] = [
  {
    slug: "inventory-valuation",
    label: "Inventory valuation",
    description: "The quantity and value of stocked items.",
    kind: "stock",
    summary: [
      { key: "products", label: "Products" },
      { key: "totalQuantity", label: "Units in stock" },
      { key: "totalValue", label: "Total value", money: true },
    ],
  },
  {
    slug: "low-stock",
    label: "Low stock",
    description: "Every product that is low or out of stock in a warehouse.",
    kind: "stock",
    summary: [
      { key: "outOfStock", label: "Out of stock" },
      { key: "lowStock", label: "Low stock" },
    ],
  },
  {
    slug: "warehouse-stock",
    label: "Warehouse stock",
    description: "Stock and value for each warehouse.",
    kind: "stock",
    summary: [
      { key: "warehouses", label: "Warehouses" },
      { key: "totalUnits", label: "Units in stock" },
      { key: "totalValue", label: "Total value", money: true },
    ],
  },
  {
    slug: "product-sales",
    label: "Product sales",
    description: "Units sold and sales per product, from orders fulfilled in the period.",
    kind: "period",
    summary: [
      { key: "ordersFulfilled", label: "Orders fulfilled" },
      { key: "unitsSold", label: "Units sold" },
      { key: "sales", label: "Sales", money: true },
    ],
  },
  {
    slug: "supplier-purchases",
    label: "Supplier purchases",
    description: "Purchases per supplier, from orders received in the period.",
    kind: "period",
    summary: [
      { key: "orders", label: "Orders received" },
      { key: "totalPurchased", label: "Total purchased", money: true },
      { key: "outstanding", label: "Outstanding", money: true },
    ],
  },
  {
    slug: "monthly",
    label: "Monthly sales & purchases",
    description: "Revenue (paid invoices) against costs (paid purchase orders) for each month.",
    kind: "period",
    summary: [
      { key: "revenue", label: "Revenue", money: true },
      { key: "costs", label: "Costs", money: true },
      { key: "net", label: "Net", money: true },
    ],
  },
];
