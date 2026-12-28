"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRightLeft,
  Boxes,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Package,
  Receipt,
  ShoppingCart,
  Tags,
  Truck,
  UserCog,
  UserRound,
  Users,
  Warehouse,
  Archive,
} from "lucide-react";
import type { Role } from "@/types/user";

const ALL: Role[] = [
  "ADMIN",
  "WAREHOUSE_MANAGER",
  "INVENTORY_STAFF",
  "SALES_STAFF",
];
const MANAGE: Role[] = ["ADMIN", "WAREHOUSE_MANAGER"];
const STOCK: Role[] = ["ADMIN", "WAREHOUSE_MANAGER", "INVENTORY_STAFF"];
const SALES: Role[] = ["ADMIN", "SALES_STAFF"];
const ADMIN: Role[] = ["ADMIN"];

const links = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: MANAGE },
  { href: "/products", label: "Products", icon: Package, roles: ALL },
  { href: "/inventory", label: "Inventory", icon: Boxes, roles: ALL },
  { href: "/stock", label: "Stock Operations", icon: ClipboardList, roles: STOCK },
  { href: "/warehouses", label: "Warehouses", icon: Warehouse, roles: ALL },
  { href: "/transfers", label: "Transfers", icon: ArrowRightLeft, roles: MANAGE },
  { href: "/suppliers", label: "Suppliers", icon: Truck, roles: MANAGE },
  { href: "/purchase-orders", label: "Purchase Orders", icon: ShoppingCart, roles: MANAGE },
  { href: "/sales-orders", label: "Sales Orders", icon: Archive, roles: ALL },
  { href: "/customers", label: "Customers", icon: UserRound, roles: SALES },
  { href: "/invoices", label: "Invoices", icon: Receipt, roles: SALES },
  { href: "/categories", label: "Categories", icon: Tags, roles: ADMIN },
  { href: "/users", label: "Users", icon: Users, roles: ADMIN },
  { href: "/reports", label: "Reports", icon: FileText, roles: MANAGE },
  { href: "/account", label: "My Account", icon: UserCog, roles: ALL },
];

type SidebarProps = {
  role: Role;
  open: boolean;
  onClose: () => void;
};

export default function Sidebar({ role, open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const visible = links.filter((link) => link.roles.includes(role));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <aside
      id="sidebar"
      aria-label="Main navigation"
      className={`fixed bottom-0 left-0 top-(--header-height) z-40 w-64 overflow-y-auto border-r border-border bg-card text-card-foreground shadow-lg transition-transform ${
        open ? "translate-x-0" : "-translate-x-full"
      }`}
      inert={!open}
    >
      <nav className="py-3">
        <ul className="flex flex-col gap-1 px-2">
          {visible.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-md px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-primary/10 hover:text-primary"
                  }`}
                >
                  <Icon size={18} aria-hidden="true" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
