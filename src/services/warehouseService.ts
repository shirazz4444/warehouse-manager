import { db } from "@/prisma/db";
import { or } from "@prisma/orm-postgres/orm-client";
import { ConflictError, NotFoundError } from "@/lib/apiResponse";
import { assertRole, assertWarehouseView, likePattern, viewableWarehouseIds } from "@/lib/serviceHelpers";
import type { Session } from "@/services/authService";
import type { AssignUserInput, CreateWarehouseInput, ListWarehousesFilters, UpdateWarehouseInput } from "@/schemas/warehouse";

function toWarehouse(w: { id: string; name: string; address: string; isActive: boolean; createdAt: Date }) {
    return {
        id: w.id,
        name: w.name,
        address: w.address,
        isActive: w.isActive,
        createdAt: w.createdAt,
    };
}

// #region READ OPERATIONS

// reading is open to every logged-in role, but inventory staff only see their assigned warehouses
export async function listWarehouses(filters: ListWarehousesFilters, session: Session) {
    const { search, isActive, page, limit } = filters;

    const scope = await viewableWarehouseIds(session);
    if (scope !== null && scope.length === 0) return { items: [], total: 0, page, limit };

    let query = db.orm.public.Warehouse.where({});
    if (scope !== null) query = query.where((w) => w.id.in(scope));
    if (isActive !== undefined) query = query.where({ isActive });
    if (search) {
        const pattern = likePattern(search);
        query = query.where((w) => or(w.name.ilike(pattern), w.address.ilike(pattern)));
    }

    const { total } = await query.aggregate((a) => ({ total: a.count() }));
    const rows = await query
        .orderBy([(w) => w.name.asc(), (w) => w.id.asc()])
        .limit(limit)
        .offset((page - 1) * limit)
        .all();

    const ids = rows.map((w) => w.id);
    const [inventory, assignments] =
        ids.length > 0
            ? await Promise.all([
                db.orm.public.WarehouseInventory.where((i) => i.warehouseId.in(ids)).all(),
                db.orm.public.WarehouseUser.where((a) => a.warehouseId.in(ids)).include("user").all(),
            ])
            : [[], []];

    const items = rows.map((w) => {
        const stock = inventory.filter((i) => i.warehouseId === w.id);
        return {
            ...toWarehouse(w),
            productCount: stock.length,
            totalStock: stock.reduce((sum, i) => sum + i.quantity, 0),
            // the assigned manager(s) for display
            managers: assignments
                .filter((a) => a.warehouseId === w.id && a.user.role === "WAREHOUSE_MANAGER")
                .map((a) => ({ id: a.user.id, fullName: a.user.fullName })),
        };
    });
    return { items, total, page, limit };
}

export async function getWarehouse(warehouseId: string, session: Session) {
    await assertWarehouseView(session, warehouseId);

    const warehouse = await db.orm.public.Warehouse.where({ id: warehouseId }).first();
    if (!warehouse) throw new NotFoundError("Warehouse not found");

    const [inventory, assignments] = await Promise.all([
        db.orm.public.WarehouseInventory.where({ warehouseId }).all(),
        db.orm.public.WarehouseUser.where({ warehouseId }).include("user").all(),
    ]);

    return {
        ...toWarehouse(warehouse),
        productCount: inventory.length,
        totalStock: inventory.reduce((sum, i) => sum + i.quantity, 0),
        // everyone assigned to this warehouse, with their roles
        users: assignments.map((a) => ({
            id: a.user.id,
            fullName: a.user.fullName,
            email: a.user.email,
            phone: a.user.phone,
            role: a.user.role,
            isActive: a.user.isActive,
        })),
    };
}

// #endregion READ OPERATIONS

// #region WRITE OPERATIONS

export async function createWarehouse(input: CreateWarehouseInput, session: Session) {
    assertRole(session, "ADMIN");

    const warehouse = await db.orm.public.Warehouse.create({
        name: input.name,
        address: input.address,
        isActive: true,
    });
    return { id: warehouse.id };
}

export async function updateWarehouse(warehouseId: string, input: UpdateWarehouseInput, session: Session): Promise<void> {
    assertRole(session, "ADMIN");

    await db.transaction(async (tx) => {
        const warehouse = await tx.orm.public.Warehouse.where({ id: warehouseId }).first();
        if (!warehouse) throw new NotFoundError("Warehouse not found");

        // a warehouse can't be deactivated while stock or unfinished orders and transfers still depend on it
        if (input.isActive === false && warehouse.isActive) {
            const [inventory, openPurchase, openOutgoing, openIncoming, confirmedSale] = await Promise.all([
                tx.orm.public.WarehouseInventory.where({ warehouseId }).all(),
                tx.orm.public.PurchaseOrder
                    .where({ warehouseId })
                    .where((o) => o.status.in(["DRAFT", "PENDING", "APPROVED"]))
                    .first(),
                tx.orm.public.StockTransfer
                    .where({ sourceWarehouseId: warehouseId })
                    .where((t) => t.status.in(["DRAFT", "IN_PROGRESS"]))
                    .first(),
                tx.orm.public.StockTransfer
                    .where({ destinationWarehouseId: warehouseId })
                    .where((t) => t.status.in(["DRAFT", "IN_PROGRESS"]))
                    .first(),
                tx.orm.public.SalesOrder.where({ warehouseId, status: "CONFIRMED" }).first(),
            ]);

            if (inventory.some((i) => i.quantity > 0)) {
                throw new ConflictError("This warehouse still has stock. Transfer or sell it first");
            }
            if (openPurchase) throw new ConflictError("This warehouse has open purchase orders. Receive or cancel them first");
            if (openOutgoing || openIncoming) {
                throw new ConflictError("This warehouse has unfinished stock transfers. Complete or cancel them first");
            }
            if (confirmedSale) throw new ConflictError("This warehouse has confirmed sales orders. Fulfil or cancel them first");
        }

        await tx.orm.public.Warehouse.where({ id: warehouseId }).update(input);
    });
}

// only warehouse managers and inventory staff are assigned to warehouses; admins already have access to all of them,
// and sales staff don't work inside warehouses
export async function assignUser(warehouseId: string, input: AssignUserInput, session: Session): Promise<void> {
    assertRole(session, "ADMIN");

    await db.transaction(async (tx) => {
        const warehouse = await tx.orm.public.Warehouse.where({ id: warehouseId }).first();
        if (!warehouse) throw new NotFoundError("Warehouse not found");

        const user = await tx.orm.public.User.where({ id: input.userId }).first();
        if (!user) throw new NotFoundError("User not found");

        if (user.role !== "WAREHOUSE_MANAGER" && user.role !== "INVENTORY_STAFF") {
            throw new ConflictError("Only warehouse managers and inventory staff can be assigned to a warehouse");
        }

        const existing = await tx.orm.public.WarehouseUser.where({ warehouseId, userId: input.userId }).first();
        if (existing) throw new ConflictError("This user is already assigned to this warehouse");

        await tx.orm.public.WarehouseUser.create({ warehouseId, userId: input.userId });
    });
}

export async function unassignUser(warehouseId: string, userId: string, session: Session): Promise<void> {
    assertRole(session, "ADMIN");

    await db.transaction(async (tx) => {
        const assignment = await tx.orm.public.WarehouseUser.where({ warehouseId, userId }).first();
        if (!assignment) throw new NotFoundError("This user is not assigned to this warehouse");

        await tx.orm.public.WarehouseUser.where({ warehouseId, userId }).deleteAll();
    });
}

// #endregion WRITE OPERATIONS