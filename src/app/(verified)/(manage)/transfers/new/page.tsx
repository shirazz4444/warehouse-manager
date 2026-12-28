import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Card from "@/components/ui/Card";
import TransferForm from "@/components/transfers/TransferForm";
import { loadProductOptions, loadWarehouseOptions } from "@/lib/pageData";
import { requireRole } from "@/services/authService";

export default async function NewTransferPage() {
  const session = await requireRole("ADMIN", "WAREHOUSE_MANAGER");

  const [sourceOptions, destinationOptions, products] = await Promise.all([
    loadWarehouseOptions(session, { actionOnly: true }),
    loadWarehouseOptions(session, { actionOnly: false }),
    loadProductOptions(session),
  ]);

  return (
    <div className="content">
      <Link href="/transfers" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        All Transfers
      </Link>

      <h1 className="text-2xl font-semibold">New Transfer</h1>

      {sourceOptions.length === 0 ? (
        <Alert variant="warning">
          You aren&apos;t assigned to any active warehouse, so you can&apos;t start a transfer yet. Ask an admin to
          assign you to one.
        </Alert>
      ) : (
        <Card>
          <TransferForm
            sourceOptions={sourceOptions}
            destinationOptions={destinationOptions}
            products={products}
          />
        </Card>
      )}
    </div>
  );
}
