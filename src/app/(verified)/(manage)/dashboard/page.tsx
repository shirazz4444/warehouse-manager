import Link from "next/link";
import {
  Boxes,
  DollarSign,
  Package,
  Receipt,
  ShoppingCart,
  Tags,
  TrendingUp,
  Truck,
} from "lucide-react";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import KpiCard from "@/components/ui/KpiCard";
import StatusBadge from "@/components/ui/StatusBadge";
import RangeToggle from "@/components/dashboard/RangeToggle";
import StockChart from "@/components/dashboard/charts/StockChart";
import TrendChart from "@/components/dashboard/charts/TrendChart";
import { centsToUSD } from "@/lib/format";
import { readFilters, type SearchParams } from "@/lib/pageParams";
import { dashboardChartsSchema } from "@/schemas/dashboard";
import { requireRole } from "@/services/authService";
import { getDashboardCharts, getDashboardKpis } from "@/services/dashboardService";

export default async function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole("ADMIN", "WAREHOUSE_MANAGER");
  const { filters } = await readFilters(dashboardChartsSchema, searchParams);

  const [kpis, charts] = await Promise.all([getDashboardKpis(session), getDashboardCharts(filters, session)]);

  type AlertRow = (typeof kpis.lowStockItems)[number];
  const alertColumns: Column<AlertRow>[] = [
    { key: "productName", label: "Product" },
    { key: "sku", label: "SKU", wrap: false },
    { key: "warehouseName", label: "Warehouse" },
    { key: "quantity", label: "Quantity", align: "right" },
    { key: "minimumStock", label: "Minimum", align: "right" },
    { key: "status", label: "Stock level", render: (r) => <StatusBadge status={r.status} /> },
  ];

  type WarehouseRow = (typeof charts.warehouseSummaries)[number];
  const warehouseColumns: Column<WarehouseRow>[] = [
    {
      key: "warehouse",
      label: "Warehouse",
      render: (w) => (
        <Link href={`/warehouses/${w.warehouseId}`} className="text-primary hover:underline">
          {w.warehouse}
        </Link>
      ),
    },
    { key: "productCount", label: "Products", align: "right" },
    { key: "totalStock", label: "Units", align: "right", render: (w) => w.totalStock.toLocaleString("en-US") },
    {
      key: "inventoryValue",
      label: "Value",
      align: "right",
      wrap: false,
      render: (w) => centsToUSD(w.inventoryValue),
    },
  ];

  return (
    <div className="content">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <RangeToggle current={filters.months} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Products" value={kpis.totalProducts} icon={Package} />
        <KpiCard label="Categories" value={kpis.totalCategories} icon={Tags} />
        <KpiCard label="Units in Stock" value={kpis.totalStock.toLocaleString("en-US")} icon={Boxes} />
        <KpiCard label="Inventory Value" value={centsToUSD(kpis.inventoryValue)} icon={DollarSign} hint="At cost price" />
        <KpiCard label="Active Suppliers" value={kpis.totalSuppliers} icon={Truck} />
        <KpiCard label="Pending Purchase Orders" value={kpis.pendingPurchaseOrders} icon={ShoppingCart} />
        <KpiCard label="Revenue" value={centsToUSD(kpis.totalRevenue)} icon={TrendingUp} hint="Paid invoices, all time" />
        <KpiCard label="Costs" value={centsToUSD(kpis.totalCosts)} icon={Receipt} hint="Paid purchase orders, all time" />
      </div>

      <Card title="Revenue and Costs by Month">
        <TrendChart data={charts.monthlyTrends} />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Stock by Category">
          <StockChart
            noun="category"
            data={charts.stockByCategory.map((c) => ({ label: c.category, totalStock: c.totalStock }))}
          />
        </Card>
        <Card title="Stock by Warehouse">
          <StockChart
            noun="warehouse"
            data={charts.warehouseSummaries.map((w) => ({ label: w.warehouse, totalStock: w.totalStock }))}
          />
        </Card>
      </div>

      <Card title="Warehouse Summary">
        <DataTable
          caption="Inventory summary by warehouse"
          columns={warehouseColumns}
          rows={charts.warehouseSummaries}
          rowKey={(w) => w.warehouseId}
          emptyMessage="No warehouses yet."
        />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`Out of Stock (${kpis.outOfStockCount})`}>
          <DataTable
            caption="Products that are out of stock"
            columns={alertColumns}
            rows={kpis.outOfStockItems}
            rowKey={(r) => `${r.warehouseName}:${r.sku}`}
            emptyMessage="Nothing is out of stock."
          />
          {kpis.outOfStockCount > kpis.outOfStockItems.length && (
            <p className="mt-3 text-sm text-muted-foreground">
              Showing the first {kpis.outOfStockItems.length}.{" "}
              <Link href="/inventory?status=out" className="text-primary hover:underline">
                See all
              </Link>
            </p>
          )}
        </Card>
        <Card title={`Low Stock (${kpis.lowStockCount})`}>
          <DataTable
            caption="Products that are low on stock"
            columns={alertColumns}
            rows={kpis.lowStockItems}
            rowKey={(r) => `${r.warehouseName}:${r.sku}`}
            emptyMessage="Nothing is low on stock."
          />
          {kpis.lowStockCount > kpis.lowStockItems.length && (
            <p className="mt-3 text-sm text-muted-foreground">
              Showing the first {kpis.lowStockItems.length}.{" "}
              <Link href="/inventory?status=low" className="text-primary hover:underline">
                See all
              </Link>
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
