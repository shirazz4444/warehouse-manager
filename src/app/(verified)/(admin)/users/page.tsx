import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import Pagination from "@/components/ui/Pagination";
import StatusBadge from "@/components/ui/StatusBadge";
import UserActions from "@/components/users/UserActions";
import UserFilters from "@/components/users/UserFilters";
import UserFormDialog from "@/components/users/UserFormDialog";
import { readFilters, type SearchParams } from "@/lib/pageParams";
import { ROLE_LABELS } from "@/lib/roleLabels";
import { listUsersSchema } from "@/schemas/user";
import { requireRole } from "@/services/authService";
import { listUsers } from "@/services/userService";
import { listWarehouses } from "@/services/warehouseService";

export default async function UsersPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole("ADMIN");
  const { filters, params, input } = await readFilters(listUsersSchema, searchParams);

  const [{ items, total, page, limit }, warehouses] = await Promise.all([
    listUsers(filters, session),
    listWarehouses({ page: 1, limit: 100 }, session),
  ]);
  const warehouseName = new Map(warehouses.items.map((w) => [w.id, w.name]));

  type Row = (typeof items)[number];
  const columns: Column<Row>[] = [
    { key: "fullName", label: "Name" },
    { key: "email", label: "Email", render: (u) => <span className="break-all">{u.email}</span> },
    { key: "phone", label: "Phone", wrap: false, render: (u) => u.phone ?? "–" },
    { key: "role", label: "Role", render: (u) => ROLE_LABELS[u.role] },
    {
      key: "warehouses",
      label: "Warehouses",
      render: (u) => {
        if (u.role === "ADMIN") return "All";
        if (!("assignedWarehouseIds" in u) || !u.assignedWarehouseIds) return "–";
        if (u.assignedWarehouseIds.length === 0) return "None assigned";
        return u.assignedWarehouseIds.map((id) => warehouseName.get(id) ?? "Unknown").join(", ");
      },
    },
    {
      key: "isActive",
      label: "Status",
      render: (u) => <StatusBadge status={u.isActive ? "ACTIVE" : "INACTIVE"} />,
    },
    {
      key: "actions",
      label: "Actions",
      width: "fit",
      render: (u) => <UserActions user={u} viewerId={session.userId} />,
    },
  ];

  return (
    <div className="content">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Users</h1>
        <UserFormDialog mode="create" viewerId={session.userId} />
      </div>

      <Card>
        <UserFilters
          search={input.search ?? ""}
          role={input.role ?? ""}
          isActive={input.isActive ?? ""}
        />
      </Card>

      <Card>
        <DataTable
          caption="Users"
          columns={columns}
          rows={items}
          rowKey={(u) => u.id}
          emptyMessage="No users found."
        />
        <Pagination page={page} limit={limit} total={total} basePath="/users" params={params} />
      </Card>
    </div>
  );
}
