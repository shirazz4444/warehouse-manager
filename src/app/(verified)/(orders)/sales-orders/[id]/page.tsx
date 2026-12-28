import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Card from "@/components/ui/Card";
import DefinitionList from "@/components/ui/DefinitionList";
import StatusBadge from "@/components/ui/StatusBadge";
import TotalsTable from "@/components/ui/TotalsTable";
import ItemsTable from "@/components/orders/ItemsTable";
import SalesOrderActions from "@/components/salesOrders/SalesOrderActions";
import SalesOrderEditDialog from "@/components/salesOrders/SalesOrderEditDialog";
import { ForbiddenError, NotFoundError } from "@/lib/apiResponse";
import { formatDateTime } from "@/lib/format";
import { loadProductOptions, loadWarehouseOptions } from "@/lib/pageData";
import { ROLES } from "@/lib/roleLabels";
import { requireRole } from "@/services/authService";
import { getOrder } from "@/services/salesOrderService";
import { listWarehouses } from "@/services/warehouseService";

export default async function SalesOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole(...ROLES);
  const { id } = await params;
  const canManage = session.role === "ADMIN" || session.role === "SALES_STAFF";

  const order = await getOrder(id, session).catch((e) => {
    if (e instanceof NotFoundError || e instanceof ForbiddenError) notFound();
    throw e;
  });

  const warehouses = await listWarehouses({ page: 1, limit: 100 }, session);
  const warehouse = warehouses.items.find((w) => w.id === order.warehouseId);

  // only a pending order can be edited or confirmed, so only then do those need their lists
  let editDialog: React.ReactNode = null;
  let confirmWarehouses: { id: string; name: string }[] = [];
  if (canManage && order.status === "PENDING") {
    const [products, activeWarehouses] = await Promise.all([
      loadProductOptions(session),
      loadWarehouseOptions(session, { actionOnly: false }),
    ]);
    confirmWarehouses = activeWarehouses;
    editDialog = (
      <SalesOrderEditDialog
        order={{
          id: order.id,
          taxRate: order.taxRate,
          discountRate: order.discountRate,
          notes: order.notes ?? "",
          items: order.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        }}
        products={products}
      />
    );
  }

  const timeline = [
    { label: "Created", at: order.createdAt },
    { label: "Confirmed", at: order.confirmedAt },
    { label: "Fulfilled (stock deducted)", at: order.fulfilledAt },
    { label: "Cancelled", at: order.cancelledAt },
  ].filter((e) => e.at);

  return (
    <div className="content">
      <Link href="/sales-orders" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        All Sales Orders
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{order.orderNumber}</h1>
          <StatusBadge status={order.status} />
        </div>
        <div className="flex flex-wrap items-start gap-3">
          {editDialog}
          <SalesOrderActions
            orderId={order.id}
            status={order.status}
            role={session.role}
            warehouses={confirmWarehouses}
            invoicePaid={order.invoiceStatus === "PAID"}
          />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Details">
          <DefinitionList
            items={[
              {
                label: "Customer",
                value: canManage ? (
                  <Link href={`/customers/${order.customerId}`} className="text-primary hover:underline">
                    {order.customerName}
                  </Link>
                ) : (
                  order.customerName
                ),
              },
              { label: "Email", value: order.customerEmail },
              {
                label: "Warehouse",
                value: warehouse ? (
                  <Link href={`/warehouses/${warehouse.id}`} className="text-primary hover:underline">
                    {warehouse.name}
                  </Link>
                ) : (
                  "Not assigned yet"
                ),
              },
              ...(canManage
                ? [
                    {
                      label: "Invoice",
                      value:
                        order.invoiceId && order.invoiceStatus ? (
                          <span className="flex items-center gap-2">
                            <Link href={`/invoices/${order.invoiceId}`} className="text-primary hover:underline">
                              View invoice
                            </Link>
                            <StatusBadge status={order.invoiceStatus} />
                          </span>
                        ) : (
                          "None yet (created when the order is confirmed)"
                        ),
                    },
                  ]
                : []),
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
