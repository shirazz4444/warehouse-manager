import { ID, ISODateTime } from "./common";
import { Role } from "./role";

// the client should never receive the password (even in its hashed state), it is stored in the database and checked on the server
export type User = {
    id: ID;
    email: string; // login identifier (must be unique)
    fullName: string;
    phone: string | null;
    role: Role;
    isActive: boolean;
    // warehouses the user has access to. inventory/sales staff have one, managers may have multiple, while admins have access to all warehouses (this is empty for them).
    assignedWarehouseIds: ID[];
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};