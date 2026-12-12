import type { Role } from "@/types/user";

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Admin",
  WAREHOUSE_MANAGER: "Warehouse Manager",
  INVENTORY_STAFF: "Inventory Staff",
  SALES_STAFF: "Sales Staff",
};

export const ROLES = Object.keys(ROLE_LABELS) as Role[];
