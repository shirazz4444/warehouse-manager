import Link from "next/link";
import { Plus } from "lucide-react";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import Pagination from "@/components/ui/Pagination";
import StatusBadge from "@/components/ui/StatusBadge";
import { buttonClass } from "@/components/ui/Button";
import SalesOrderFilters from "@/components/salesOrders/SalesOrderFilters";
import { centsToUSD, formatDate } from "@/lib/format";
import { readFilters, type SearchParams } from "@/lib/pageParams";
import { ROLES } from "@/lib/roleLabels";
import { listOrdersSchema } from "@/schemas/salesOrder";
import { requireRole } from "@/services/authService";
import { listOrders } from "@/services/salesOrderService";
import { listWarehouses } from "@/services/warehouseService";

export default async function SalesOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole(...ROLES);
  const { filters, params, input } = await readFilters(listOrdersSchema, searchParams);
  const canCreate = session.role === "ADMIN" || session.role === "SALES_STAFF";

  const [{ items, total, page, limit }, warehouses] = await Promise.all([
    listOrders(filters, session),
    listWarehouses({ page: 1, limit: 100 }, session),
  ]);
  const warehouseName = new Map(warehouses.items.map((w) => [w.id, w.name]));

  type Row = (typeof items)[number];
  const columns: Column<Row>[] = [
    {
      key: "orderNumber",
      label: "Order",
      wrap: false,
      render: (o) => (
        <Link href={`/sales-orders/${o.id}`} className="font-medium text-primary hover:underline">
          {o.orderNumber}
        </Link>
      ),
    },
    { key: "customerName", label: "Customer" },
    { key: "status", label: "Status", render: (o) => <StatusBadge status={o.status} /> },
    {
      key: "warehouse",
      label: "Warehouse",
      render: (o) => (o.warehouseId ? (warehouseName.get(o.warehouseId) ?? "Unknown") : "Not assigned"),
    },
    { key: "total", label: "Total", align: "right", wrap: false, render: (o) => centsToUSD(o.total) },
    { key: "createdAt", label: "Created", wrap: false, render: (o) => formatDate(o.createdAt) },
  ];

  return (
    <div className="content">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Sales Orders</h1>
        {canCreate && (
          <Link href="/sales-orders/new" className={buttonClass()}>
            <Plus size={18} aria-hidden="true" />
            New Order
          </Link>
        )}
      </div>
      {session.role === "INVENTORY_STAFF" && (
        <p className="text-muted-foreground">You can see the orders assigned to your warehouses.</p>
      )}

      <Card>
        <SalesOrderFilters
          search={input.search ?? ""}
          status={input.status ?? ""}
          warehouseId={input.warehouseId ?? ""}
          startDate={input.startDate ?? ""}
          endDate={input.endDate ?? ""}
          warehouses={warehouses.items.map((w) => ({ id: w.id, name: w.name }))}
        />
      </Card>

      <Card>
        <DataTable
          caption="Sales orders"
          columns={columns}
          rows={items}
          rowKey={(o) => o.id}
          emptyMessage="No orders found."
        />
        <Pagination page={page} limit={limit} total={total} basePath="/sales-orders" params={params} />
      </Card>
    </div>
  );
}
