import type { Metadata } from "next";
import Link from "next/link";
import { Warehouse } from "lucide-react";

export const metadata: Metadata = {
  title: "Cool Warehouses Co. (Orders)",
};

// the customer-facing pages (/order, /orders/[token], /invoice/[token]); no login needed, so nothing here checks the session
// remains secure because the pages where data can be transformed are locked behind tokens in the URL which are functionally unguessable
export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <header className="sticky top-0 z-50 flex h-header items-center gap-4 border-b border-border bg-card px-[max(5vw,1.5rem)] shadow-sm">
        <Link
          href="/order"
          className="flex shrink-0 items-center gap-2 text-primary"
          aria-label="Cool Warehouses Co."
        >
          <Warehouse size={32} aria-hidden="true" />
          <span className="hidden text-xl font-semibold sm:inline">
            Cool Warehouses Co.
          </span>
        </Link>
        <Link
          href="/order"
          className="ml-auto rounded-md border-2 border-primary px-4 py-2 font-medium text-primary"
        >
          Place an order
        </Link>
      </header>
      <main>{children}</main>
    </>
  );
}
