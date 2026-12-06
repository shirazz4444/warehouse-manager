import { ID, ISODateTime } from "./common";

// original roles: Admin, Warehouse Manager, Inventory Staff, Sales Staff
// admins have access to all warehouses, while warehouse managers have access to one or more warehouses, and inventory/sales staff have access to exactly one warehouse.

export type Role = {
    id: ID;
    name: string;
    maxAssignedWarehouses: number | null; // null means unlimited
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};