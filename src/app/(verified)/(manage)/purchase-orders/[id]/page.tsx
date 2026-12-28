import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Card from "@/components/ui/Card";
import DefinitionList from "@/components/ui/DefinitionList";
import StatusBadge from "@/components/ui/StatusBadge";
import TotalsTable from "@/components/ui/TotalsTable";
import ItemsTable from "@/components/orders/ItemsTable";
import PurchaseOrderActions from "@/components/purchaseOrders/PurchaseOrderActions";
import PurchaseOrderEditDialog from "@/components/purchaseOrders/PurchaseOrderEditDialog";
import { NotFoundError } from "@/lib/apiResponse";
import { dateOf } from "@/lib/dates";
import { formatDate, formatDateTime } from "@/lib/format";
import { loadProductOptions, loadWarehouseOptions } from "@/lib/pageData";
import { requireRole } from "@/services/authService";
import { getPurchaseOrder } from "@/services/purchaseOrderService";
import { listSuppliers } from "@/services/supplierService";

export default async function PurchaseOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole("ADMIN", "WAREHOUSE_MANAGER");
  const { id } = await params;

  const order = await getPurchaseOrder(id, session).catch((e) => {
    if (e instanceof NotFoundError) notFound();
    throw e;
  });

  // only a draft can be edited, so only then does the edit form need its lists
  let editDialog: React.ReactNode = null;
  if (order.status === "DRAFT") {
    const [suppliers, warehouses, products] = await Promise.all([
      listSuppliers({ isActive: true, page: 1, limit: 100 }, session),
      loadWarehouseOptions(session, { actionOnly: true }),
      loadProductOptions(session),
    ]);
    editDialog = (
      <PurchaseOrderEditDialog
        order={{
          id: order.id,
          supplierId: order.supplierId,
          warehouseId: order.warehouseId,
          taxRate: order.taxRate,
          discountRate: order.discountRate,
          expectedAt: order.expectedAt ? dateOf(order.expectedAt) : "",
          notes: order.notes ?? "",
          items: order.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        }}
        suppliers={suppliers.items.map((s) => ({ id: s.id, name: s.companyName }))}
        warehouses={warehouses}
        products={products}
      />
    );
  }

  const timeline = [
    { label: "Created", at: order.createdAt },
    { label: "Sent to supplier", at: order.sentAt },
    { label: "Approved by supplier", at: order.approvedAt },
    { label: "Received", at: order.receivedAt },
    { label: "Paid", at: order.paidAt },
    { label: "Cancelled", at: order.cancelledAt },
  ].filter((e) => e.at);

  return (
    <div className="content">
      <Link href="/purchase-orders" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        All Purchase Orders
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{order.orderNumber}</h1>
          <StatusBadge status={order.status} />
          {order.isPaid ? <StatusBadge status="PAID" /> : order.status === "RECEIVED" && <StatusBadge status="UNPAID" />}
        </div>
        <div className="flex flex-wrap items-start gap-3">
          {editDialog}
          <PurchaseOrderActions orderId={order.id} status={order.status} isPaid={order.isPaid} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Details">
          <DefinitionList
            items={[
              {
                label: "Supplier",
                value: (
                  <Link href={`/suppliers/${order.supplierId}`} className="text-primary hover:underline">
                    {order.supplierName}
                  </Link>
                ),
              },
              {
                label: "Warehouse",
                value: (
                  <Link href={`/warehouses/${order.warehouseId}`} className="text-primary hover:underline">
                    {order.warehouseName}
                  </Link>
                ),
              },
              { label: "Expected", value: order.expectedAt ? formatDate(order.expectedAt) : "–" },
              { label: "Notes", value: order.notes ?? "–" },
            ]}
          />
        </Card>

        <Card title="Timeline">
          <ul className="flex flex-col gap-2">
            {timeline.map((e) => (
              <li key={e.label} className="flex justify-between gap-4">
                <span>{e.label}</span>
                <span className="text-muted-foreground">{formatDateTime(e.at!)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Items">
        <div className="flex flex-col gap-4">
          <ItemsTable caption={`Items on ${order.orderNumber}`} items={order.items} />
          <TotalsTable
            subtotal={order.subtotal}
            discountRate={order.discountRate}
            discountAmount={order.discountAmount}
            taxRate={order.taxRate}
            taxAmount={order.taxAmount}
            total={order.total}
          />
        </div>
      </Card>
    </div>
  );
}
