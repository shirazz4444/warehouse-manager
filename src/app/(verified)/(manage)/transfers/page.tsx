import Link from "next/link";
import { Plus } from "lucide-react";
import Card from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import Pagination from "@/components/ui/Pagination";
import StatusBadge from "@/components/ui/StatusBadge";
import { buttonClass } from "@/components/ui/Button";
import TransferFilters from "@/components/transfers/TransferFilters";
import { formatDate } from "@/lib/format";
import { readFilters, type SearchParams } from "@/lib/pageParams";
import { listTransfersSchema } from "@/schemas/stockTransfer";
import { requireRole } from "@/services/authService";
import { listTransfers } from "@/services/stockTransferService";
import { listWarehouses } from "@/services/warehouseService";

export default async function TransfersPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requireRole("ADMIN", "WAREHOUSE_MANAGER");
  const { filters, params, input } = await readFilters(listTransfersSchema, searchParams);

  const [{ items, total, page, limit }, warehouses] = await Promise.all([
    listTransfers(filters, session),
    listWarehouses({ page: 1, limit: 100 }, session),
  ]);

  type Row = (typeof items)[number];
  const columns: Column<Row>[] = [
    {
      key: "transferNumber",
      label: "Transfer",
      wrap: false,
      render: (t) => (
        <Link href={`/transfers/${t.id}`} className="font-medium text-primary hover:underline">
          {t.transferNumber}
        </Link>
      ),
    },
    { key: "sourceWarehouseName", label: "From" },
    { key: "destinationWarehouseName", label: "To" },
    { key: "itemCount", label: "Products", align: "right" },
    { key: "status", label: "Status", render: (t) => <StatusBadge status={t.status} /> },
    { key: "createdAt", label: "Created", wrap: false, render: (t) => formatDate(t.createdAt) },
  ];

  return (
    <div className="content">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Stock Transfers</h1>
        <Link href="/transfers/new" className={buttonClass()}>
          <Plus size={18} aria-hidden="true" />
          New Transfer
        </Link>
      </div>

      <Card>
        <TransferFilters
          search={input.search ?? ""}
          status={input.status ?? ""}
          warehouseId={input.warehouseId ?? ""}
          warehouses={warehouses.items.map((w) => ({ id: w.id, name: w.name }))}
        />
      </Card>

      <Card>
        <DataTable
          caption="Stock transfers"
          columns={columns}
          rows={items}
          rowKey={(t) => t.id}
          emptyMessage="No transfers found."
        />
        <Pagination page={page} limit={limit} total={total} basePath="/transfers" params={params} />
      </Card>
    </div>
  );
}
