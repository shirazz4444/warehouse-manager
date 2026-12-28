import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Card from "@/components/ui/Card";
import PurchaseOrderForm from "@/components/purchaseOrders/PurchaseOrderForm";
import { loadProductOptions, loadWarehouseOptions } from "@/lib/pageData";
import { requireRole } from "@/services/authService";
import { listSuppliers } from "@/services/supplierService";

export default async function NewPurchaseOrderPage() {
  const session = await requireRole("ADMIN", "WAREHOUSE_MANAGER");

  const [suppliers, warehouses, products] = await Promise.all([
    listSuppliers({ isActive: true, page: 1, limit: 100 }, session),
    loadWarehouseOptions(session, { actionOnly: true }),
    loadProductOptions(session),
  ]);

  return (
    <div className="content">
      <Link href="/purchase-orders" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        All Purchase Orders
      </Link>

      <h1 className="text-2xl font-semibold">New Purchase Order</h1>

      {warehouses.length === 0 ? (
        <Alert variant="warning">
          You aren&apos;t assigned to any active warehouse, so you can&apos;t create purchase orders yet. Ask an admin
          to assign you to one.
        </Alert>
      ) : (
        <Card>
          <PurchaseOrderForm
            suppliers={suppliers.items.map((s) => ({ id: s.id, name: s.companyName }))}
            warehouses={warehouses}
            products={products}
          />
        </Card>
      )}
    </div>
  );
}
