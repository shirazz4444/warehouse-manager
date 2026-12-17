export type Role =
    | "ADMIN"
    | "WAREHOUSE_MANAGER"
    | "INVENTORY_STAFF"
    | "SALES_STAFF";

/**
 * all users are employees of the company
 * non-employees should not have active user accounts
 * the client should never receive the password (even in its hashed state), it is stored in the database and checked on the server
 */
type UserBase = {
    id: string;
    email: string; // login identifier (must be unique)
    fullName: string;
    phone: string | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
};

/**
 * warehouse assignments only apply to warehouse managers and inventory staff, so only those roles have assignedWarehouseIds
 * 
 * admins can view and act in every warehouse, and sales staff can view every warehouse but never act in one (they work through orders)
 * both are determined by role alone, so neither has any assignments
 * 
 * warehouse managers can view every warehouse but can only perform actions for their own assigned warehouses
 * inventory staff can only view and perform some actions for their own assigned warehouses
 */
export type User =
    | (UserBase & {
        role: "ADMIN" | "SALES_STAFF";
    })
    | (UserBase & {
        role: "WAREHOUSE_MANAGER" | "INVENTORY_STAFF";
        assignedWarehouseIds: string[];
    });