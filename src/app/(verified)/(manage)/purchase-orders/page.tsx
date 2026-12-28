import Link from "next/link";
import { Plus } from "lucide-react";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import Pagination from "@/components/ui/Pagination";
import StatusBadge from "@/components/ui/StatusBadge";
import { buttonClass } from "@/components/ui/Button";
import PurchaseOrderFilters from "@/components/purchaseOrders/PurchaseOrderFilters";
import { centsToUSD, formatDate } from "@/lib/format";
import { readFilters, type SearchParams } from "@/lib/pageParams";
import { listPurchaseOrdersSchema } from "@/schemas/purchaseOrder";
import { requireRole } from "@/services/authService";
import { listPurchaseOrders } from "@/services/purchaseOrderService";
import { listSuppliers } from "@/services/supplierService";
import { listWarehouses } from "@/services/warehouseService";

export default async function PurchaseOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole("ADMIN", "WAREHOUSE_MANAGER");
  const { filters, params, input } = await readFilters(listPurchaseOrdersSchema, searchParams);

  const [{ items, total, page, limit }, suppliers, warehouses] = await Promise.all([
    listPurchaseOrders(filters, session),
    listSuppliers({ page: 1, limit: 100 }, session),
    listWarehouses({ page: 1, limit: 100 }, session),
  ]);

  type Row = (typeof items)[number];
  const columns: Column<Row>[] = [
    {
      key: "orderNumber",
      label: "Order",
      wrap: false,
      render: (o) => (
        <Link href={`/purchase-orders/${o.id}`} className="font-medium text-primary hover:underline">
          {o.orderNumber}
        </Link>
      ),
    },
    { key: "supplierName", label: "Supplier" },
    { key: "warehouseName", label: "Warehouse" },
    { key: "status", label: "Status", render: (o) => <StatusBadge status={o.status} /> },
    { key: "total", label: "Total", align: "right", wrap: false, render: (o) => centsToUSD(o.total) },
    {
      key: "payment",
      label: "Payment",
      render: (o) => (o.isPaid ? <StatusBadge status="PAID" /> : o.status === "RECEIVED" ? <StatusBadge status="UNPAID" /> : "–"),
    },
    { key: "expectedAt", label: "Expected", wrap: false, render: (o) => (o.expectedAt ? formatDate(o.expectedAt) : "–") },
    { key: "createdAt", label: "Created", wrap: false, render: (o) => formatDate(o.createdAt) },
  ];

  return (
    <div className="content">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Purchase Orders</h1>
        <Link href="/purchase-orders/new" className={buttonClass()}>
          <Plus size={18} aria-hidden="true" />
          New Purchase Order
        </Link>
      </div>

      <Card>
        <PurchaseOrderFilters
          search={input.search ?? ""}
          status={input.status ?? ""}
          supplierId={input.supplierId ?? ""}
          warehouseId={input.warehouseId ?? ""}
          startDate={input.startDate ?? ""}
          endDate={input.endDate ?? ""}
          suppliers={suppliers.items.map((s) => ({ id: s.id, name: s.companyName }))}
          warehouses={warehouses.items.map((w) => ({ id: w.id, name: w.name }))}
        />
      </Card>

      <Card>
        <DataTable
          caption="Purchase orders"
          columns={columns}
          rows={items}
          rowKey={(o) => o.id}
          emptyMessage="No purchase orders found."
        />
        <Pagination page={page} limit={limit} total={total} basePath="/purchase-orders" params={params} />
      </Card>
    </div>
  );
}
