import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Card from "@/components/ui/Card";
import SalesOrderForm from "@/components/salesOrders/SalesOrderForm";
import { loadProductOptions } from "@/lib/pageData";
import { requireRole } from "@/services/authService";

export default async function NewSalesOrderPage() {
  const session = await requireRole("ADMIN", "SALES_STAFF");
  const products = await loadProductOptions(session);

  return (
    <div className="content">
      <Link href="/sales-orders" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        All Sales Orders
      </Link>

      <h1 className="text-2xl font-semibold">New Sales Order</h1>

      <Card>
        <SalesOrderForm products={products} />
      </Card>
    </div>
  );
}
