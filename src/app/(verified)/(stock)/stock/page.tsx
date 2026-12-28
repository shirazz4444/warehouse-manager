import Link from "next/link";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import Pagination from "@/components/ui/Pagination";
import MinimumStockDialog from "@/components/stock/MinimumStockDialog";
import StockFilters from "@/components/stock/StockFilters";
import StockOperationDialog from "@/components/stock/StockOperationDialog";
import { formatDateTime, labelOf } from "@/lib/format";
import { readFilters, type SearchParams } from "@/lib/pageParams";
import { actionableWarehouseIds } from "@/lib/serviceHelpers";
import { listStockTransactionsSchema } from "@/schemas/stock";
import { requireRole } from "@/services/authService";
import { listProducts } from "@/services/productService";
import { listStockTransactions } from "@/services/stockService";
import { listWarehouses } from "@/services/warehouseService";

export default async function StockPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole("ADMIN", "WAREHOUSE_MANAGER", "INVENTORY_STAFF");
  const { filters, params, input } = await readFilters(listStockTransactionsSchema, searchParams);
  const canSetMinimum = session.role !== "INVENTORY_STAFF";
  const canSeeProcurement = session.role !== "INVENTORY_STAFF"; // purchase order and transfer pages

  const [history, warehouses, products, actionable] = await Promise.all([
    listStockTransactions(filters, session),
    listWarehouses({ page: 1, limit: 100 }, session),
    listProducts({ isActive: true, sortBy: "name", sortDir: "asc", page: 1, limit: 100 }, session),
    actionableWarehouseIds(session),
  ]);

  // managers can see every warehouse but only act in their own, and only active warehouses can have stock changes
  const viewOptions = warehouses.items.map((w) => ({ id: w.id, name: w.name }));
  const actionOptions = warehouses.items
    .filter((w) => w.isActive && (actionable === null || actionable.includes(w.id)))
    .map((w) => ({ id: w.id, name: w.name }));
  const productOptions = products.items.map((p) => ({ id: p.id, name: p.name, sku: p.sku }));

  type Row = (typeof history.items)[number];

  function referenceCell(t: Row) {
    if (t.referenceType === "MANUAL") return t.reason ?? "–";
    const label = labelOf(t.referenceType);
    if (!t.referenceId) return label;

    const href =
      t.referenceType === "SALES_ORDER"
        ? `/sales-orders/${t.referenceId}`
        : canSeeProcurement
          ? t.referenceType === "PURCHASE_ORDER"
            ? `/purchase-orders/${t.referenceId}`
            : `/transfers/${t.referenceId}`
          : null;
    return href ? (
      <Link href={href} className="text-primary hover:underline">
        {label}
      </Link>
    ) : (
      label
    );
  }

  const columns: Column<Row>[] = [
    { key: "createdAt", label: "When", wrap: false, render: (t) => formatDateTime(t.createdAt) },
    { key: "warehouseName", label: "Warehouse" },
    {
      key: "productName",
      label: "Product",
      render: (t) => (
        <Link href={`/products/${t.productId}`} className="text-primary hover:underline">
          {t.productName}
        </Link>
      ),
    },
    {
      key: "quantity",
      label: "Change",
      align: "right",
      wrap: false,
      render: (t) => (
        <span className={t.quantity > 0 ? "text-success" : "text-destructive"}>
          {t.quantity > 0 ? `+${t.quantity}` : t.quantity}
        </span>
      ),
    },
    {
      key: "quantityAfter",
      label: "Quantity",
      align: "right",
      wrap: false,
      render: (t) => `${t.quantityBefore} → ${t.quantityAfter}`,
    },
    { key: "reference", label: "Source / reason", width: 2, render: referenceCell },
    { key: "actorName", label: "By" },
  ];

  return (
    <div className="content">
      <h1 className="text-2xl font-semibold">Stock Operations</h1>

      <Card title="Change Stock">
        {actionOptions.length === 0 ? (
          <p className="text-muted-foreground">
            You aren&apos;t assigned to any active warehouse yet, so you can&apos;t change stock. Ask an admin to assign
            you to one.
          </p>
        ) : (
          <div className="flex flex-wrap gap-3">
            <StockOperationDialog mode="in" warehouses={actionOptions} products={productOptions} />
            <StockOperationDialog mode="out" warehouses={actionOptions} products={productOptions} />
            <StockOperationDialog mode="adjust" warehouses={actionOptions} products={productOptions} />
            {canSetMinimum && <MinimumStockDialog warehouses={actionOptions} products={productOptions} />}
          </div>
        )}
      </Card>

      <Card title="Movement History">
        <StockFilters
          warehouseId={input.warehouseId ?? ""}
          productId={input.productId ?? ""}
          transactionType={input.transactionType ?? ""}
          referenceType={input.referenceType ?? ""}
          startDate={input.startDate ?? ""}
          endDate={input.endDate ?? ""}
          warehouses={viewOptions}
          products={productOptions}
        />
      </Card>

      <Card>
        <DataTable
          caption="Stock movement history"
          columns={columns}
          rows={history.items}
          rowKey={(t) => t.id}
          emptyMessage="No stock movements found."
        />
        <Pagination page={history.page} limit={history.limit} total={history.total} basePath="/stock" params={params} />
      </Card>
    </div>
  );
}
