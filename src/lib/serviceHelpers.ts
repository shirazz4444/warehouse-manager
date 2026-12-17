import { ForbiddenError } from "@/lib/apiResponse";
import { db } from "@/prisma/db";
import type { Session } from "@/services/authService";
import type { Role } from "@/types/user";

export function assertRole(session: Session, ...roles: Role[]): void {
    if (!roles.includes(session.role)) throw new ForbiddenError();
}

// escapes % and _ so that search queries containing them don't do anything weird with the LIKE operator
export function likePattern(text: string): string {
    return `%${text.replace(/[\\%_]/g, "\\$&")}%`;
}

async function assignedWarehouseIds(userId: string): Promise<string[]> {
    const assignments = await db.orm.public.WarehouseUser.where({ userId }).all();
    return assignments.map((a) => a.warehouseId);
}

// the warehouses this user can view; null means all of them
// everyone can view every warehouse except inventory staff, who can only view their assigned ones
export async function viewableWarehouseIds(session: Session): Promise<string[] | null> {
    if (session.role === "INVENTORY_STAFF") return assignedWarehouseIds(session.userId);
    return null;
}

// the warehouses this user can perform actions in (stock operations, transfers, receiving purchase orders); null means all of them
// admins can act anywhere, managers and inventory staff only in their assigned warehouses, and sales staff nowhere
// (sales staff work through orders; fulfilling an order is an order action and is checked by the order services, not here)
export async function actionableWarehouseIds(session: Session): Promise<string[] | null> {
    if (session.role === "ADMIN") return null;
    if (session.role === "SALES_STAFF") return [];
    return assignedWarehouseIds(session.userId);
}

export async function assertWarehouseView(session: Session, warehouseId: string): Promise<void> {
    const ids = await viewableWarehouseIds(session);
    if (ids !== null && !ids.includes(warehouseId)) {
        throw new ForbiddenError("You do not have access to this warehouse");
    }
}

export async function assertWarehouseAction(session: Session, warehouseId: string): Promise<void> {
    const ids = await actionableWarehouseIds(session);
    if (ids !== null && !ids.includes(warehouseId)) {
        throw new ForbiddenError("You can only perform this action in a warehouse you are assigned to");
    }
}