import Link from "next/link";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import Pagination from "@/components/ui/Pagination";
import StatusBadge from "@/components/ui/StatusBadge";
import InventoryFilters from "@/components/inventory/InventoryFilters";
import { readFilters, type SearchParams } from "@/lib/pageParams";
import { ROLES } from "@/lib/roleLabels";
import { listInventorySchema } from "@/schemas/stock";
import { requireRole } from "@/services/authService";
import { listInventory } from "@/services/stockService";
import { listWarehouses } from "@/services/warehouseService";

export default async function InventoryPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole(...ROLES);
  const { filters, params, input } = await readFilters(listInventorySchema, searchParams);

  const [{ items, total, page, limit }, warehouses] = await Promise.all([
    listInventory(filters, session),
    listWarehouses({ page: 1, limit: 100 }, session),
  ]);

  type Row = (typeof items)[number];
  const columns: Column<Row>[] = [
    {
      key: "productName",
      label: "Product",
      width: 3,
      render: (r) => (
        <Link href={`/products/${r.productId}`} className="font-medium text-primary hover:underline">
          {r.productName}
        </Link>
      ),
    },
    { key: "sku", label: "SKU", wrap: false },
    {
      key: "warehouseName",
      label: "Warehouse",
      render: (r) => (
        <Link href={`/warehouses/${r.warehouseId}`} className="text-primary hover:underline">
          {r.warehouseName}
        </Link>
      ),
    },
    { key: "quantity", label: "Quantity", align: "right", render: (r) => r.quantity.toLocaleString("en-US") },
    { key: "minimumStock", label: "Minimum", align: "right" },
    { key: "status", label: "Stock level", render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <div className="content">
      <h1 className="text-2xl font-semibold">Inventory</h1>
      {session.role === "INVENTORY_STAFF" && (
        <p className="text-muted-foreground">You can see stock for the warehouses you&apos;re assigned to.</p>
      )}

      <Card>
        <InventoryFilters
          search={input.search ?? ""}
          warehouseId={input.warehouseId ?? ""}
          status={input.status ?? ""}
          warehouses={warehouses.items.map((w) => ({ id: w.id, name: w.name }))}
        />
      </Card>

      <Card>
        <DataTable
          caption="Stock levels by product and warehouse"
          columns={columns}
          rows={items}
          rowKey={(r) => `${r.warehouseId}:${r.productId}`}
          emptyMessage="No stock found."
        />
        <Pagination page={page} limit={limit} total={total} basePath="/inventory" params={params} />
      </Card>
    </div>
  );
}
