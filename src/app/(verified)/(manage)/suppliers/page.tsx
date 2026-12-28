import Link from "next/link";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import Pagination from "@/components/ui/Pagination";
import StatusBadge from "@/components/ui/StatusBadge";
import SupplierActions from "@/components/suppliers/SupplierActions";
import SupplierFilters from "@/components/suppliers/SupplierFilters";
import SupplierFormDialog from "@/components/suppliers/SupplierFormDialog";
import { centsToUSD } from "@/lib/format";
import { readFilters, type SearchParams } from "@/lib/pageParams";
import { listSuppliersSchema } from "@/schemas/supplier";
import { requireRole } from "@/services/authService";
import { listSuppliers } from "@/services/supplierService";

export default async function SuppliersPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole("ADMIN", "WAREHOUSE_MANAGER");
  const { filters, params, input } = await readFilters(listSuppliersSchema, searchParams);
  const { items, total, page, limit } = await listSuppliers(filters, session);
  const isAdmin = session.role === "ADMIN";

  type Row = (typeof items)[number];
  const columns: Column<Row>[] = [
    {
      key: "companyName",
      label: "Company",
      render: (s) => (
        <Link href={`/suppliers/${s.id}`} className="font-medium text-primary hover:underline">
          {s.companyName}
        </Link>
      ),
    },
    { key: "contactPerson", label: "Contact" },
    { key: "email", label: "Email", render: (s) => <span className="break-all">{s.email}</span> },
    { key: "phone", label: "Phone", wrap: false },
    {
      key: "outstandingBalance",
      label: "Outstanding",
      align: "right",
      wrap: false,
      render: (s) => centsToUSD(s.outstandingBalance),
    },
    {
      key: "isActive",
      label: "Status",
      render: (s) => <StatusBadge status={s.isActive ? "ACTIVE" : "INACTIVE"} />,
    },
    ...(isAdmin
      ? ([
          {
            key: "actions",
            label: "Actions",
            width: "fit",
            render: (s) => <SupplierActions supplier={s} />,
          },
        ] satisfies Column<Row>[])
      : []),
  ];

  return (
    <div className="content">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Suppliers</h1>
        {isAdmin && <SupplierFormDialog mode="create" />}
      </div>

      <Card>
        <SupplierFilters search={input.search ?? ""} isActive={input.isActive ?? ""} />
      </Card>

      <Card>
        <DataTable
          caption="Suppliers"
          columns={columns}
          rows={items}
          rowKey={(s) => s.id}
          emptyMessage="No suppliers found."
        />
        <Pagination page={page} limit={limit} total={total} basePath="/suppliers" params={params} />
      </Card>
    </div>
  );
}
