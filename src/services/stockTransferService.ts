import { db, type Tx } from "@/prisma/db";
import { or } from "@prisma/orm-postgres/orm-client";
import { ConflictError, NotFoundError } from "@/lib/apiResponse";
import { generateUnique } from "@/lib/identifiers";
import { generateDocumentNumber } from "@/lib/identifiers";
import { assertRole, assertWarehouseAction, likePattern } from "@/lib/serviceHelpers";
import { applyStockChange } from "@/services/stockService";
import type { Session } from "@/services/authService";
import type {
    CreateTransferInput,
    ListTransfersFilters,
    UpdateTransferInput,
} from "@/schemas/stockTransfer";

// transfers are a management function: admins and warehouse managers, who need action access on the SOURCE warehouse
// (the destination only has to exist and be active)
const ROLES = ["ADMIN", "WAREHOUSE_MANAGER"] as const;

async function assertActiveWarehouse(tx: Tx, warehouseId: string, label: string) {
    const warehouse = await tx.orm.public.Warehouse.where({ id: warehouseId }).first();
    if (!warehouse) throw new NotFoundError(`${label} warehouse not found`);
    if (!warehouse.isActive) throw new ConflictError(`${label} warehouse is no longer active`);
}

// product name and SKU are snapshots taken when the items are saved
async function buildItems(tx: Tx, items: { productId: string; quantity: number }[]) {
    const ids = items.map((i) => i.productId);
    const products = await tx.orm.public.Product.where((p) => p.id.in(ids)).all();
    const byId = new Map(products.map((p) => [p.id, p]));

    return items.map((item) => {
        const product = byId.get(item.productId);
        if (!product) throw new NotFoundError("Product not found");
        return { productId: item.productId, quantity: item.quantity, productName: product.name, productSku: product.sku };
    });
}

async function loadTransfer(tx: Tx, transferId: string, session: Session) {
    const transfer = await tx.orm.public.StockTransfer.where({ id: transferId }).first();
    if (!transfer) throw new NotFoundError("Transfer not found");
    await assertWarehouseAction(session, transfer.sourceWarehouseId);
    return transfer;
}

// #region READ OPERATIONS

export async function listTransfers(filters: ListTransfersFilters, session: Session) {
    assertRole(session, ...ROLES);
    const { search, status, warehouseId, page, limit } = filters;

    let query = db.orm.public.StockTransfer.where({});
    if (status) query = query.where({ status });
    if (search) {
        const pattern = likePattern(search);
        query = query.where((t) => t.transferNumber.ilike(pattern));
    }
    if (warehouseId) {
        query = query.where((t) => or(t.sourceWarehouseId.in([warehouseId]), t.destinationWarehouseId.in([warehouseId])));
    }

    const { total } = await query.aggregate((a) => ({ total: a.count() }));
    const rows = await query
        .orderBy([(t) => t.createdAt.desc(), (t) => t.id.desc()])
        .include("sourceWarehouse")
        .include("destinationWarehouse")
        .limit(limit)
        .offset((page - 1) * limit)
        .all();

    const ids = rows.map((t) => t.id);
    const items = ids.length > 0 ? await db.orm.public.StockTransferItem.where((i) => i.stockTransferId.in(ids)).all() : [];

    return {
        items: rows.map((t) => ({
            id: t.id,
            transferNumber: t.transferNumber,
            status: t.status,
            sourceWarehouseId: t.sourceWarehouseId,
            sourceWarehouseName: t.sourceWarehouse.name,
            destinationWarehouseId: t.destinationWarehouseId,
            destinationWarehouseName: t.destinationWarehouse.name,
            itemCount: items.filter((i) => i.stockTransferId === t.id).length,
            createdAt: t.createdAt,
        })),
        total,
        page,
        limit,
    };
}

export async function getTransfer(transferId: string, session: Session) {
    assertRole(session, ...ROLES);

    const transfer = await db.orm.public.StockTransfer
        .where({ id: transferId })
        .include("sourceWarehouse")
        .include("destinationWarehouse")
        .first();
    if (!transfer) throw new NotFoundError("Transfer not found");

    const items = await db.orm.public.StockTransferItem
        .where({ stockTransferId: transferId })
        .orderBy([(i) => i.productName.asc(), (i) => i.id.asc()])
        .all();

    return {
        id: transfer.id,
        transferNumber: transfer.transferNumber,
        status: transfer.status,
        sourceWarehouseId: transfer.sourceWarehouseId,
        sourceWarehouseName: transfer.sourceWarehouse.name,
        destinationWarehouseId: transfer.destinationWarehouseId,
        destinationWarehouseName: transfer.destinationWarehouse.name,
        notes: transfer.notes,
        startedAt: transfer.startedAt,
        startedById: transfer.startedById,
        completedAt: transfer.completedAt,
        completedById: transfer.completedById,
        cancelledAt: transfer.cancelledAt,
        cancelledById: transfer.cancelledById,
        createdById: transfer.createdById,
        createdAt: transfer.createdAt,
        items: items.map((i) => ({
            id: i.id,
            productId: i.productId,
            productName: i.productName,
            productSku: i.productSku,
            quantity: i.quantity,
        })),
    };
}

// #endregion READ OPERATIONS

// #region WRITE OPERATIONS

export async function createTransfer(input: CreateTransferInput, session: Session) {
    assertRole(session, ...ROLES);
    await assertWarehouseAction(session, input.sourceWarehouseId);

    return db.transaction(async (tx) => {
        await assertActiveWarehouse(tx, input.sourceWarehouseId, "Source");
        await assertActiveWarehouse(tx, input.destinationWarehouseId, "Destination");
        const items = await buildItems(tx, input.items);

        const transferNumber = await generateUnique(
            () => generateDocumentNumber("TRF"),
            async (n) => !!(await tx.orm.public.StockTransfer.where({ transferNumber: n }).first())
        );

        const transfer = await tx.orm.public.StockTransfer.create({
            transferNumber,
            sourceWarehouseId: input.sourceWarehouseId,
            destinationWarehouseId: input.destinationWarehouseId,
            status: "DRAFT",
            notes: input.notes,
            createdById: session.userId,
        });
        for (const item of items) {
            await tx.orm.public.StockTransferItem.create({ stockTransferId: transfer.id, ...item });
        }
        return { id: transfer.id, transferNumber };
    });
}

// only a draft can be edited; providing items replaces the whole list
export async function updateTransfer(transferId: string, input: UpdateTransferInput, session: Session): Promise<void> {
    assertRole(session, ...ROLES);

    await db.transaction(async (tx) => {
        const transfer = await loadTransfer(tx, transferId, session);
        if (transfer.status !== "DRAFT") throw new ConflictError("Only a draft transfer can be edited");

        const destinationId = input.destinationWarehouseId ?? transfer.destinationWarehouseId;
        if (destinationId === transfer.sourceWarehouseId) {
            throw new ConflictError("The source and destination must be different warehouses");
        }
        if (input.destinationWarehouseId !== undefined) await assertActiveWarehouse(tx, destinationId, "Destination");

        const items = input.items ? await buildItems(tx, input.items) : null;

        // the status check makes sure the transfer wasn't started while this edit was being processed
        const claimed = await tx.orm.public.StockTransfer.where({ id: transferId, status: "DRAFT" }).update({
            destinationWarehouseId: destinationId,
            ...(input.notes !== undefined && { notes: input.notes }),
        });
        if (!claimed) throw new ConflictError("Only a draft transfer can be edited");

        if (items) {
            await tx.orm.public.StockTransferItem.where({ stockTransferId: transferId }).deleteAll();
            for (const item of items) {
                await tx.orm.public.StockTransferItem.create({ stockTransferId: transferId, ...item });
            }
        }
    });
}

// starting a transfer doesn't move any stock, that only happens when it's completed
export async function startTransfer(transferId: string, session: Session): Promise<void> {
    assertRole(session, ...ROLES);

    await db.transaction(async (tx) => {
        await loadTransfer(tx, transferId, session);

        const claimed = await tx.orm.public.StockTransfer.where({ id: transferId, status: "DRAFT" }).update({
            status: "IN_PROGRESS",
            startedAt: new Date(),
            startedById: session.userId,
        });
        if (!claimed) throw new ConflictError("Only a draft transfer can be started");
    });
}

/**
 * deducts from the source and adds to the destination for every item as one atomic operation: if anything fails
 * (e.g. the source doesn't have enough stock) the whole thing rolls back, including the status change
 * claiming the status first means a double submit completes the transfer exactly once
 */
export async function completeTransfer(transferId: string, session: Session): Promise<void> {
    assertRole(session, ...ROLES);

    await db.transaction(async (tx) => {
        const transfer = await loadTransfer(tx, transferId, session);
        await assertActiveWarehouse(tx, transfer.destinationWarehouseId, "Destination");

        const claimed = await tx.orm.public.StockTransfer.where({ id: transferId, status: "IN_PROGRESS" }).update({
            status: "COMPLETED",
            completedAt: new Date(),
            completedById: session.userId,
        });
        if (!claimed) throw new ConflictError("Only an in-progress transfer can be completed");

        const items = await tx.orm.public.StockTransferItem.where({ stockTransferId: transferId }).all();

        // items and warehouses are processed in a fixed order so that simultaneous transfers lock rows in the same order
        for (const item of [...items].sort((a, b) => a.productId.localeCompare(b.productId))) {
            const moves = [
                { warehouseId: transfer.sourceWarehouseId, delta: -item.quantity },
                { warehouseId: transfer.destinationWarehouseId, delta: item.quantity },
            ].sort((a, b) => a.warehouseId.localeCompare(b.warehouseId));

            for (const move of moves) {
                await applyStockChange(tx, {
                    warehouseId: move.warehouseId,
                    productId: item.productId,
                    delta: move.delta,
                    actorId: session.userId,
                    referenceType: "STOCK_TRANSFER",
                    referenceId: transferId,
                    reason: null,
                    label: item.productName,
                });
            }
        }
    });
}

// a draft or in-progress transfer can be cancelled; neither has moved any stock
export async function cancelTransfer(transferId: string, session: Session): Promise<void> {
    assertRole(session, ...ROLES);

    await db.transaction(async (tx) => {
        await loadTransfer(tx, transferId, session);

        const claimed = await tx.orm.public.StockTransfer
            .where({ id: transferId })
            .where((t) => t.status.in(["DRAFT", "IN_PROGRESS"]))
            .update({ status: "CANCELLED", cancelledAt: new Date(), cancelledById: session.userId });
        if (!claimed) throw new ConflictError("Only a draft or in-progress transfer can be cancelled");
    });
}

// #endregion WRITE OPERATIONS