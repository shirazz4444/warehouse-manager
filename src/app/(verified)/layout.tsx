import type { Metadata } from "next";
import Header from "@/components/layout/Header";
import { requireRole } from "@/services/authService";

export const metadata: Metadata = {
  title: "Cool Warehouses Co. (Signed In)",
};

export default async function VerifiedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireRole(
    "ADMIN",
    "WAREHOUSE_MANAGER",
    "SALES_STAFF",
    "INVENTORY_STAFF",
  );
  return (
    <>
      <Header role={session.role} />
      <main>{children}</main>
    </>
  );
}
