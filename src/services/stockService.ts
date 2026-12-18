import { db, type Tx } from "@/prisma/db";
import { BadRequestError, ConflictError, NotFoundError } from "@/lib/apiResponse";
import { endOfDay, startOfDay } from "@/lib/dates";
import { assertRole, assertWarehouseAction, viewableWarehouseIds } from "@/lib/serviceHelpers";
import { stockStatusOf } from "@/lib/stockStatus";
import type { Session } from "@/services/authService";
import type {
    ListInventoryFilters,
    ListStockTransactionsFilters,
    SetMinimumStockInput,
    StockAdjustmentInput,
    StockOperationInput,
} from "@/schemas/stock";

const MAX_ATTEMPTS = 3;

// #region CORE STOCK CHANGE

export type StockChange = {
    warehouseId: string;
    productId: string;
    delta: number; // signed and never 0: positive adds stock, negative removes it
    actorId: string;
    referenceType: "MANUAL" | "PURCHASE_ORDER" | "SALES_ORDER" | "STOCK_TRANSFER";
    referenceId: string | null; // null only for MANUAL
    reason: string | null; // required for MANUAL, null otherwise
    label?: string; // the product's name, for error messages
    expectedBefore?: number; // fail if the quantity isn't this, used by adjustments that are based on a counted quantity
};

/**
 * the only place inventory quantities are ever changed (internal: callers do their own role checks)
 * must be called inside a transaction so the quantity change, the stock transaction record, and whatever else the
 * caller did all succeed or fail together
 *
 * the quantity is changed with a compare-and-set (update only if the quantity is still what we just read), so two
 * simultaneous requests can never both consume the same remaining stock: the loser re-reads and re-checks
 */
export async function applyStockChange(tx: Tx, change: StockChange): Promise<{ quantityBefore: number; quantityAfter: number }> {
    const { warehouseId, productId, delta } = change;
    if (!Number.isInteger(delta) || delta === 0) throw new Error("A stock change must be a non-zero whole number");
    const label = change.label ?? "this product";

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const row = await tx.orm.public.WarehouseInventory.where({ warehouseId, productId }).first();
        const before = row?.quantity ?? 0;
        const after = before + delta;

        if (change.expectedBefore !== undefined && before !== change.expectedBefore) {
            throw new ConflictError(`Stock for ${label} changed while this was being processed. Please try again`);
        }
        if (after < 0) {
            throw new ConflictError(`Not enough stock for ${label}: ${before} available, ${-delta} needed`);
        }

        if (!row) {
            await tx.orm.public.WarehouseInventory.create({ warehouseId, productId, quantity: after, minimumStock: 0 });
        } else {
            const updated = await tx.orm.public.WarehouseInventory
                .where({ id: row.id, quantity: before })
                .update({ quantity: after });
            if (!updated) continue; // the quantity changed since it was read, so read it again
        }

        await tx.orm.public.StockTransaction.create({
            warehouseId,
            productId,
            referenceType: change.referenceType,
            referenceId: change.referenceId,
            transactionType: delta > 0 ? "IN" : "OUT",
            quantity: delta,
            quantityBefore: before,
            quantityAfter: after,
            actorId: change.actorId,
            reason: change.reason,
        });
        return { quantityBefore: before, quantityAfter: after };
    }

    throw new ConflictError(`Stock for ${label} changed while this was being processed. Please try again`);
}

// #endregion CORE STOCK CHANGE

// #region MANUAL OPERATIONS

const MANUAL_ROLES = ["ADMIN", "WAREHOUSE_MANAGER", "INVENTORY_STAFF"] as const;

async function loadTargets(tx: Tx, warehouseId: string, productId: string) {
    const warehouse = await tx.orm.public.Warehouse.where({ id: warehouseId }).first();
    if (!warehouse) throw new NotFoundError("Warehouse not found");
    if (!warehouse.isActive) throw new ConflictError("This warehouse is no longer active");

    const product = await tx.orm.public.Product.where({ id: productId }).first();
    if (!product) throw new NotFoundError("Product not found");
    return { product };
}

export async function stockIn(input: StockOperationInput, session: Session) {
    assertRole(session, ...MANUAL_ROLES);
    await assertWarehouseAction(session, input.warehouseId);

    return db.transaction(async (tx) => {
        const { product } = await loadTargets(tx, input.warehouseId, input.productId);
        return applyStockChange(tx, {
            warehouseId: input.warehouseId,
            productId: input.productId,
            delta: input.quantity,
            actorId: session.userId,
            referenceType: "MANUAL",
            referenceId: null,
            reason: input.reason,
            label: product.name,
        });
    });
}

export async function stockOut(input: StockOperationInput, session: Session) {
    assertRole(session, ...MANUAL_ROLES);
    await assertWarehouseAction(session, input.warehouseId);

    return db.transaction(async (tx) => {
        const { product } = await loadTargets(tx, input.warehouseId, input.productId);
        return applyStockChange(tx, {
            warehouseId: input.warehouseId,
            productId: input.productId,
            delta: -input.quantity,
            actorId: session.userId,
            referenceType: "MANUAL",
            referenceId: null,
            reason: input.reason,
            label: product.name,
        });
    });
}

// sets stock to the counted quantity by recording the difference as an IN or OUT transaction
export async function adjustStock(input: StockAdjustmentInput, session: Session) {
    assertRole(session, ...MANUAL_ROLES);
    await assertWarehouseAction(session, input.warehouseId);

    return db.transaction(async (tx) => {
        const { product } = await loadTargets(tx, input.warehouseId, input.productId);

        const row = await tx.orm.public.WarehouseInventory
            .where({ warehouseId: input.warehouseId, productId: input.productId })
            .first();
        const current = row?.quantity ?? 0;
        const delta = input.newQuantity - current;
        if (delta === 0) throw new BadRequestError("The counted quantity matches the current stock, so there is nothing to adjust");

        return applyStockChange(tx, {
            warehouseId: input.warehouseId,
            productId: input.productId,
            delta,
            actorId: session.userId,
            referenceType: "MANUAL",
            referenceId: null,
            reason: input.reason,
            label: product.name,
            expectedBefore: current,
        });
    });
}

// creates the inventory row (with no stock) if the product has never been stocked in this warehouse
// changes no quantity, so it records no stock transaction
export async function setMinimumStock(input: SetMinimumStockInput, session: Session): Promise<void> {
    assertRole(session, "ADMIN", "WAREHOUSE_MANAGER");
    await assertWarehouseAction(session, input.warehouseId);

    await db.transaction(async (tx) => {
        await loadTargets(tx, input.warehouseId, input.productId);

        const row = await tx.orm.public.WarehouseInventory
            .where({ warehouseId: input.warehouseId, productId: input.productId })
            .first();
        if (row) {
            await tx.orm.public.WarehouseInventory.where({ id: row.id }).update({ minimumStock: input.minimumStock });
        } else {
            await tx.orm.public.WarehouseInventory.create({
                warehouseId: input.warehouseId,
                productId: input.productId,
                quantity: 0,
                minimumStock: input.minimumStock,
            });
        }
    });
}

// #endregion MANUAL OPERATIONS

// #region READ OPERATIONS

/*
every role can read inventory, but only for the warehouses they can view (inventory staff are limited to their assigned ones)
status "alert" lists everything low or out of stock, which is the low-stock alert list
*/
export async function listInventory(filters: ListInventoryFilters, session: Session) {
    const { warehouseId, productId, search, status, page, limit } = filters;

    const scope = await viewableWarehouseIds(session);
    if (scope !== null && scope.length === 0) return { items: [], total: 0, page, limit };

    let query = db.orm.public.WarehouseInventory.where({});
    if (scope !== null) query = query.where((i) => i.warehouseId.in(scope));
    if (warehouseId) query = query.where({ warehouseId });
    if (productId) query = query.where({ productId });

    const rows = await query.include("product").include("warehouse").all();

    const needle = search?.toLowerCase();
    const items = rows
        .map((i) => ({
            warehouseId: i.warehouseId,
            warehouseName: i.warehouse.name,
            productId: i.productId,
            productName: i.product.name,
            sku: i.product.sku,
            quantity: i.quantity,
            minimumStock: i.minimumStock,
            status: stockStatusOf(i.quantity, i.minimumStock),
        }))
        .filter((i) => !needle || i.productName.toLowerCase().includes(needle) || i.sku.toLowerCase().includes(needle))
        .filter((i) => {
            if (status === "low") return i.status === "LOW";
            if (status === "out") return i.status === "OUT";
            if (status === "alert") return i.status !== "OK";
            return true;
        })
        .sort((a, b) => a.productName.localeCompare(b.productName) || a.warehouseName.localeCompare(b.warehouseName));

    return { items: items.slice((page - 1) * limit, page * limit), total: items.length, page, limit };
}

// movement history, newest first; sales staff don't see it
export async function listStockTransactions(filters: ListStockTransactionsFilters, session: Session) {
    assertRole(session, ...MANUAL_ROLES);
    const { warehouseId, productId, referenceType, transactionType, startDate, endDate, page, limit } = filters;

    const scope = await viewableWarehouseIds(session);
    if (scope !== null && scope.length === 0) return { items: [], total: 0, page, limit };

    let query = db.orm.public.StockTransaction.where({});
    if (scope !== null) query = query.where((t) => t.warehouseId.in(scope));
    if (warehouseId) query = query.where({ warehouseId });
    if (productId) query = query.where({ productId });
    if (referenceType) query = query.where({ referenceType });
    if (transactionType) query = query.where({ transactionType });
    if (startDate) query = query.where((t) => t.createdAt.gte(startOfDay(startDate)));
    if (endDate) query = query.where((t) => t.createdAt.lte(endOfDay(endDate)));

    const { total } = await query.aggregate((a) => ({ total: a.count() }));
    const rows = await query
        .orderBy([(t) => t.createdAt.desc(), (t) => t.id.desc()])
        .include("product")
        .include("warehouse")
        .include("actor")
        .limit(limit)
        .offset((page - 1) * limit)
        .all();

    const items = rows.map((t) => ({
        id: t.id,
        warehouseId: t.warehouseId,
        warehouseName: t.warehouse.name,
        productId: t.productId,
        productName: t.product.name,
        sku: t.product.sku,
        referenceType: t.referenceType,
        referenceId: t.referenceId,
        transactionType: t.transactionType,
        quantity: t.quantity,
        quantityBefore: t.quantityBefore,
        quantityAfter: t.quantityAfter,
        reason: t.reason,
        actorId: t.actorId,
        actorName: t.actor.fullName,
        createdAt: t.createdAt,
    }));
    return { items, total, page, limit };
}

// #endregion READ OPERATIONS