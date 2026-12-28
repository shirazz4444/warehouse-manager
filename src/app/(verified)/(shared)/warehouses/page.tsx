import Link from "next/link";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import Pagination from "@/components/ui/Pagination";
import StatusBadge from "@/components/ui/StatusBadge";
import WarehouseActions from "@/components/warehouses/WarehouseActions";
import WarehouseFilters from "@/components/warehouses/WarehouseFilters";
import WarehouseFormDialog from "@/components/warehouses/WarehouseFormDialog";
import { readFilters, type SearchParams } from "@/lib/pageParams";
import { ROLES } from "@/lib/roleLabels";
import { listWarehousesSchema } from "@/schemas/warehouse";
import { requireRole } from "@/services/authService";
import { listWarehouses } from "@/services/warehouseService";

export default async function WarehousesPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole(...ROLES);
  const { filters, params, input } = await readFilters(listWarehousesSchema, searchParams);
  const { items, total, page, limit } = await listWarehouses(filters, session);
  const isAdmin = session.role === "ADMIN";

  type Row = (typeof items)[number];
  const columns: Column<Row>[] = [
    {
      key: "name",
      label: "Warehouse",
      render: (w) => (
        <Link href={`/warehouses/${w.id}`} className="font-medium text-primary hover:underline">
          {w.name}
        </Link>
      ),
    },
    { key: "address", label: "Address" },
    {
      key: "managers",
      label: "Manager",
      render: (w) => (w.managers.length > 0 ? w.managers.map((m) => m.fullName).join(", ") : "None assigned"),
    },
    { key: "productCount", label: "Products", align: "right" },
    {
      key: "totalStock",
      label: "Total Stock",
      align: "right",
      render: (w) => w.totalStock.toLocaleString("en-US"),
    },
    {
      key: "isActive",
      label: "Status",
      render: (w) => <StatusBadge status={w.isActive ? "ACTIVE" : "INACTIVE"} />,
    },
    ...(isAdmin
      ? ([
          {
            key: "actions",
            label: "Actions",
            width: "fit",
            render: (w) => <WarehouseActions warehouse={w} />,
          },
        ] satisfies Column<Row>[])
      : []),
  ];

  return (
    <div className="content">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Warehouses</h1>
        {isAdmin && <WarehouseFormDialog mode="create" />}
      </div>

      <Card>
        <WarehouseFilters search={input.search ?? ""} isActive={input.isActive ?? ""} />
      </Card>

      <Card>
        <DataTable
          caption="Warehouses"
          columns={columns}
          rows={items}
          rowKey={(w) => w.id}
          emptyMessage="No warehouses found."
        />
        <Pagination page={page} limit={limit} total={total} basePath="/warehouses" params={params} />
      </Card>
    </div>
  );
}
