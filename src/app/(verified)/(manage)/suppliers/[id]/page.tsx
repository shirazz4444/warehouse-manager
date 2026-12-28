import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, DollarSign, Package, ShoppingCart } from "lucide-react";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import DefinitionList from "@/components/ui/DefinitionList";
import KpiCard from "@/components/ui/KpiCard";
import StatusBadge from "@/components/ui/StatusBadge";
import SupplierActions from "@/components/suppliers/SupplierActions";
import { NotFoundError } from "@/lib/apiResponse";
import { centsToUSD, formatDate } from "@/lib/format";
import { requireRole } from "@/services/authService";
import { getSupplier } from "@/services/supplierService";

export default async function SupplierDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole("ADMIN", "WAREHOUSE_MANAGER");
  const { id } = await params;

  const supplier = await getSupplier(id, session).catch((e) => {
    if (e instanceof NotFoundError) notFound();
    throw e;
  });

  type ProductRow = (typeof supplier.products)[number];
  const productColumns: Column<ProductRow>[] = [
    {
      key: "name",
      label: "Product",
      render: (p) => (
        <Link href={`/products/${p.id}`} className="text-primary hover:underline">
          {p.name}
        </Link>
      ),
    },
    { key: "sku", label: "SKU", wrap: false },
    { key: "costPrice", label: "Cost Price", align: "right", wrap: false, render: (p) => centsToUSD(p.costPrice) },
    {
      key: "isActive",
      label: "Status",
      render: (p) => <StatusBadge status={p.isActive ? "ACTIVE" : "INACTIVE"} />,
    },
  ];

  type OrderRow = (typeof supplier.purchaseOrders)[number];
  const orderColumns: Column<OrderRow>[] = [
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
    { key: "status", label: "Status", render: (o) => <StatusBadge status={o.status} /> },
    { key: "total", label: "Total", align: "right", wrap: false, render: (o) => centsToUSD(o.total) },
    {
      key: "payment",
      label: "Payment",
      render: (o) => (o.isPaid ? <StatusBadge status="PAID" /> : o.status === "RECEIVED" ? <StatusBadge status="UNPAID" /> : "–"),
    },
    { key: "receivedAt", label: "Received", wrap: false, render: (o) => (o.receivedAt ? formatDate(o.receivedAt) : "–") },
    { key: "createdAt", label: "Created", wrap: false, render: (o) => formatDate(o.createdAt) },
  ];

  return (
    <div className="content">
      <Link href="/suppliers" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        All Suppliers
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{supplier.companyName}</h1>
        {session.role === "ADMIN" && <SupplierActions supplier={supplier} />}
      </div>

      <Card title="Contact Details">
        <DefinitionList
          items={[
            { label: "Contact person", value: supplier.contactPerson },
            { label: "Email", value: supplier.email },
            { label: "Phone", value: supplier.phone },
            { label: "Address", value: supplier.address },
            {
              label: "Status",
              value: <StatusBadge status={supplier.isActive ? "ACTIVE" : "INACTIVE"} />,
            },
          ]}
        />
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard
          label="Outstanding Balance"
          value={centsToUSD(supplier.outstandingBalance)}
          icon={DollarSign}
          hint="Received orders not yet paid"
        />
        <KpiCard label="Products" value={supplier.products.length} icon={Package} />
        <KpiCard label="Purchase Orders" value={supplier.purchaseOrders.length} icon={ShoppingCart} />
      </div>

      <Card title="Products Supplied">
        <DataTable
          caption={`Products supplied by ${supplier.companyName}`}
          columns={productColumns}
          rows={supplier.products}
          rowKey={(p) => p.id}
          emptyMessage="No products are mapped to this supplier."
        />
      </Card>

      <Card title="Purchase History">
        <DataTable
          caption={`Purchase orders placed with ${supplier.companyName}`}
          columns={orderColumns}
          rows={supplier.purchaseOrders}
          rowKey={(o) => o.id}
          emptyMessage="No purchase orders yet."
        />
      </Card>
    </div>
  );
}
