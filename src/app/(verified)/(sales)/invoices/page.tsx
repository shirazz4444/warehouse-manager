import Link from "next/link";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import Pagination from "@/components/ui/Pagination";
import StatusBadge from "@/components/ui/StatusBadge";
import InvoiceFilters from "@/components/invoices/InvoiceFilters";
import { centsToUSD, formatDate, labelOf } from "@/lib/format";
import { readFilters, type SearchParams } from "@/lib/pageParams";
import { listInvoicesSchema } from "@/schemas/invoice";
import { requireRole } from "@/services/authService";
import { listInvoices } from "@/services/invoiceService";

export default async function InvoicesPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole("ADMIN", "SALES_STAFF");
  const { filters, params, input } = await readFilters(listInvoicesSchema, searchParams);
  const { items, total, page, limit } = await listInvoices(filters, session);

  type Row = (typeof items)[number];
  const columns: Column<Row>[] = [
    {
      key: "invoiceNumber",
      label: "Invoice",
      wrap: false,
      render: (i) => (
        <Link href={`/invoices/${i.id}`} className="font-medium text-primary hover:underline">
          {i.invoiceNumber}
        </Link>
      ),
    },
    { key: "customerName", label: "Customer" },
    { key: "status", label: "Status", render: (i) => <StatusBadge status={i.status} /> },
    { key: "total", label: "Total", align: "right", wrap: false, render: (i) => centsToUSD(i.total) },
    {
      key: "paymentMethod",
      label: "Paid by",
      render: (i) => (i.paymentMethod ? labelOf(i.paymentMethod) : "–"),
    },
    { key: "createdAt", label: "Created", wrap: false, render: (i) => formatDate(i.createdAt) },
  ];

  return (
    <div className="content">
      <h1 className="text-2xl font-semibold">Invoices</h1>
      <p className="text-muted-foreground">Invoices are created automatically when a sales order is confirmed.</p>

      <Card>
        <InvoiceFilters
          search={input.search ?? ""}
          status={input.status ?? ""}
          startDate={input.startDate ?? ""}
          endDate={input.endDate ?? ""}
        />
      </Card>

      <Card>
        <DataTable
          caption="Invoices"
          columns={columns}
          rows={items}
          rowKey={(i) => i.id}
          emptyMessage="No invoices found."
        />
        <Pagination page={page} limit={limit} total={total} basePath="/invoices" params={params} />
      </Card>
    </div>
  );
}
