import { ID, ISODateTime } from "./common";

export type Role =
| "ADMIN"
| "WAREHOUSE_MANAGER"
| "INVENTORY_STAFF"
| "SALES_STAFF";

// the client should never receive the password (even in its hashed state), it is stored in the database and checked on the server
export type User = {
    id: ID;
    email: string; // login identifier (must be unique)
    fullName: string;
    phone: string | null;
    role: Role;
    isActive: boolean;
    assignedWarehouseIds: ID[] | null; // warehouses the user has access to. null indicates access to all warehouses (admin only)
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};