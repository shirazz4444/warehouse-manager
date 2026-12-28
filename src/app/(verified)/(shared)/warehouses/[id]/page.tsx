import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Boxes, Package } from "lucide-react";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import DefinitionList from "@/components/ui/DefinitionList";
import KpiCard from "@/components/ui/KpiCard";
import StatusBadge from "@/components/ui/StatusBadge";
import { buttonClass } from "@/components/ui/Button";
import WarehouseActions from "@/components/warehouses/WarehouseActions";
import {
  AssignUserForm,
  UnassignButton,
  type Candidate,
} from "@/components/warehouses/WarehouseAssignments";
import { ForbiddenError, NotFoundError } from "@/lib/apiResponse";
import { ROLES, ROLE_LABELS } from "@/lib/roleLabels";
import { requireRole } from "@/services/authService";
import { listUsers } from "@/services/userService";
import { getWarehouse } from "@/services/warehouseService";

export default async function WarehouseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole(...ROLES);
  const { id } = await params;
  const isAdmin = session.role === "ADMIN";

  const warehouse = await getWarehouse(id, session).catch((e) => {
    // a warehouse the user isn't allowed to see looks the same as one that doesn't exist
    if (e instanceof NotFoundError || e instanceof ForbiddenError) notFound();
    throw e;
  });

  // only admins can assign people, and only warehouse managers and inventory staff are assigned to warehouses
  let candidates: Candidate[] = [];
  if (isAdmin) {
    const assigned = new Set(warehouse.users.map((u) => u.id));
    const users = await listUsers({ isActive: true, page: 1, limit: 100 }, session);
    candidates = users.items
      .filter((u) => (u.role === "WAREHOUSE_MANAGER" || u.role === "INVENTORY_STAFF") && !assigned.has(u.id))
      .map((u) => ({ id: u.id, fullName: u.fullName, role: u.role }));
  }

  type Row = (typeof warehouse.users)[number];
  const columns: Column<Row>[] = [
    { key: "fullName", label: "Name" },
    { key: "email", label: "Email", render: (u) => <span className="break-all">{u.email}</span> },
    { key: "phone", label: "Phone", wrap: false, render: (u) => u.phone ?? "–" },
    { key: "role", label: "Role", render: (u) => ROLE_LABELS[u.role] },
    {
      key: "isActive",
      label: "Status",
      render: (u) => <StatusBadge status={u.isActive ? "ACTIVE" : "INACTIVE"} />,
    },
    ...(isAdmin
      ? ([
          {
            key: "actions",
            label: "Actions",
            width: "fit",
            render: (u) => <UnassignButton warehouseId={warehouse.id} userId={u.id} name={u.fullName} />,
          },
        ] satisfies Column<Row>[])
      : []),
  ];

  return (
    <div className="content">
      <Link href="/warehouses" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        All Warehouses
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{warehouse.name}</h1>
        {isAdmin && <WarehouseActions warehouse={warehouse} />}
      </div>

      <Card title="Details">
        <DefinitionList
          items={[
            { label: "Address", value: warehouse.address },
            {
              label: "Status",
              value: <StatusBadge status={warehouse.isActive ? "ACTIVE" : "INACTIVE"} />,
            },
          ]}
        />
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <KpiCard label="Products Stocked" value={warehouse.productCount} icon={Package} />
        <KpiCard label="Total Units" value={warehouse.totalStock.toLocaleString("en-US")} icon={Boxes} />
      </div>

      <div>
        <Link href={`/inventory?warehouseId=${warehouse.id}`} className={buttonClass("secondary")}>
          View this warehouse&apos;s inventory
        </Link>
      </div>

      <Card title="Assigned Users">
        <DataTable
          caption={`Users assigned to ${warehouse.name}`}
          columns={columns}
          rows={warehouse.users}
          rowKey={(u) => u.id}
          emptyMessage="No one is assigned to this warehouse yet."
        />
        {isAdmin && (
          <div className="mt-4 border-t border-border pt-4">
            <AssignUserForm warehouseId={warehouse.id} candidates={candidates} />
          </div>
        )}
      </Card>
    </div>
  );
}
