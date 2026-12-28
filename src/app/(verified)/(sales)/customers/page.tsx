import Link from "next/link";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import Pagination from "@/components/ui/Pagination";
import SearchBar from "@/components/ui/SearchBar";
import CustomerFormDialog from "@/components/customers/CustomerFormDialog";
import { centsToUSD } from "@/lib/format";
import { readFilters, type SearchParams } from "@/lib/pageParams";
import { listCustomersSchema } from "@/schemas/customer";
import { requireRole } from "@/services/authService";
import { listCustomers } from "@/services/customerService";

export default async function CustomersPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole("ADMIN", "SALES_STAFF");
  const { filters, params } = await readFilters(listCustomersSchema, searchParams);
  const { items, total, page, limit } = await listCustomers(filters, session);

  type Row = (typeof items)[number];
  const columns: Column<Row>[] = [
    {
      key: "name",
      label: "Customer",
      render: (c) => (
        <Link href={`/customers/${c.id}`} className="font-medium text-primary hover:underline">
          {c.name}
        </Link>
      ),
    },
    { key: "email", label: "Email", render: (c) => <span className="break-all">{c.email}</span> },
    { key: "phone", label: "Phone", wrap: false, render: (c) => c.phone ?? "–" },
    { key: "address", label: "Address", render: (c) => c.address ?? "–" },
    { key: "totalOrders", label: "Orders", align: "right" },
    { key: "totalSpent", label: "Total Spent", align: "right", wrap: false, render: (c) => centsToUSD(c.totalSpent) },
    { key: "actions", label: "Actions", width: "fit", render: (c) => <CustomerFormDialog mode="edit" customer={c} /> },
  ];

  return (
    <div className="content">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Customers</h1>
        <CustomerFormDialog mode="create" />
      </div>

      <Card>
        <SearchBar action="/customers" search={filters.search ?? ""} placeholder="Name, email, or phone" />
      </Card>

      <Card>
        <DataTable
          caption="Customers"
          columns={columns}
          rows={items}
          rowKey={(c) => c.id}
          emptyMessage="No customers found."
        />
        <Pagination page={page} limit={limit} total={total} basePath="/customers" params={params} />
      </Card>
    </div>
  );
}
