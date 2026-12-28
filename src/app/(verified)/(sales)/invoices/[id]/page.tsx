import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Card from "@/components/ui/Card";
import DefinitionList from "@/components/ui/DefinitionList";
import StatusBadge from "@/components/ui/StatusBadge";
import TotalsTable from "@/components/ui/TotalsTable";
import InvoiceActions from "@/components/invoices/InvoiceActions";
import ItemsTable from "@/components/orders/ItemsTable";
import { NotFoundError } from "@/lib/apiResponse";
import { centsToUSD, formatDateTime, labelOf } from "@/lib/format";
import { requireRole } from "@/services/authService";
import { getInvoice } from "@/services/invoiceService";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole("ADMIN", "SALES_STAFF");
  const { id } = await params;

  const invoice = await getInvoice(id, session).catch((e) => {
    if (e instanceof NotFoundError) notFound();
    throw e;
  });

  const timeline = [
    { label: "Created", at: invoice.createdAt },
    { label: "Issued", at: invoice.issuedAt },
    { label: "Paid", at: invoice.paidAt },
    { label: "Voided", at: invoice.voidedAt },
  ].filter((e) => e.at);

  return (
    <div className="content">
      <Link href="/invoices" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        All Invoices
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{invoice.invoiceNumber}</h1>
          <StatusBadge status={invoice.status} />
        </div>
        <div className="flex flex-wrap items-start gap-3">
          <InvoiceActions invoiceId={invoice.id} status={invoice.status} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Details">
          <DefinitionList
            items={[
              {
                label: "Customer",
                value: (
                  <Link href={`/customers/${invoice.customerId}`} className="text-primary hover:underline">
                    {invoice.customerName}
                  </Link>
                ),
              },
              { label: "Email", value: invoice.customerEmail },
              {
                label: "Sales order",
                value: (
                  <Link href={`/sales-orders/${invoice.salesOrderId}`} className="text-primary hover:underline">
                    {invoice.orderNumber}
                  </Link>
                ),
              },
              { label: "Amount paid", value: centsToUSD(invoice.amountPaid) },
              { label: "Payment method", value: invoice.paymentMethod ? labelOf(invoice.paymentMethod) : "–" },
              { label: "Notes", value: invoice.notes ?? "–" },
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
          <ItemsTable caption={`Items on ${invoice.invoiceNumber}`} items={invoice.items} />
          <TotalsTable
            subtotal={invoice.subtotal}
            discountRate={invoice.discountRate}
            discountAmount={invoice.discountAmount}
            taxRate={invoice.taxRate}
            taxAmount={invoice.taxAmount}
            total={invoice.total}
          />
        </div>
      </Card>
    </div>
  );
}
