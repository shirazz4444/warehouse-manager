import { ID, ISODateTime } from "./common";

// original roles: Admin, Warehouse Manager, Inventory Staff, Sales Staff
// admins have access to all warehouses, while warehouse managers have access to one or more warehouses, and inventory/sales staff have access to exactly one warehouse.
export type Role = { // TODO: some components use the old implementation of role and need to be fixed to support role existing as a database object instead of an enum
    id: ID;
    name: string;
    maxAssignedWarehouses: number | null; // null means unlimited (admin only)
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};

// the client should never receive the password (even in its hashed state), it is stored in the database and checked on the server
export type User = {
    id: ID;
    email: string; // login identifier (must be unique)
    fullName: string;
    phone: string | null;
    role: Role;
    isActive: boolean;
    // warehouses the user has access to. inventory/sales staff have one, managers may have multiple, while admins have access to all warehouses (this is null for them only).
    assignedWarehouseIds: ID[] | null;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};