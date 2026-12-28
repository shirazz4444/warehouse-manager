import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, DollarSign, ShoppingBag } from "lucide-react";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import DefinitionList from "@/components/ui/DefinitionList";
import KpiCard from "@/components/ui/KpiCard";
import StatusBadge from "@/components/ui/StatusBadge";
import CustomerFormDialog from "@/components/customers/CustomerFormDialog";
import { NotFoundError } from "@/lib/apiResponse";
import { centsToUSD, formatDate } from "@/lib/format";
import { requireRole } from "@/services/authService";
import { getCustomer } from "@/services/customerService";

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole("ADMIN", "SALES_STAFF");
  const { id } = await params;

  const customer = await getCustomer(id, session).catch((e) => {
    if (e instanceof NotFoundError) notFound();
    throw e;
  });

  type Row = (typeof customer.orders)[number];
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
    { key: "status", label: "Status", render: (o) => <StatusBadge status={o.status} /> },
    {
      key: "invoiceStatus",
      label: "Invoice",
      render: (o) => (o.invoiceStatus ? <StatusBadge status={o.invoiceStatus} /> : "–"),
    },
    { key: "total", label: "Total", align: "right", wrap: false, render: (o) => centsToUSD(o.total) },
    { key: "createdAt", label: "Created", wrap: false, render: (o) => formatDate(o.createdAt) },
  ];

  return (
    <div className="content">
      <Link href="/customers" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        All Customers
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{customer.name}</h1>
        <CustomerFormDialog mode="edit" customer={customer} />
      </div>

      <Card title="Contact Details">
        <DefinitionList
          items={[
            { label: "Email", value: customer.email },
            { label: "Phone", value: customer.phone ?? "–" },
            { label: "Address", value: customer.address ?? "–" },
            { label: "Customer since", value: formatDate(customer.createdAt) },
          ]}
        />
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <KpiCard label="Orders" value={customer.totalOrders} icon={ShoppingBag} hint="Not counting cancelled orders" />
        <KpiCard
          label="Total Spent"
          value={centsToUSD(customer.totalSpent)}
          icon={DollarSign}
          hint="Paid invoices only"
        />
      </div>

      <Card title="Order History">
        <DataTable
          caption={`Orders placed for ${customer.name}`}
          columns={columns}
          rows={customer.orders}
          rowKey={(o) => o.id}
          emptyMessage="No orders yet."
        />
      </Card>
    </div>
  );
}
