import { db, type Tx } from "@/prisma/db";
import { BadRequestError, ConflictError, NotFoundError } from "@/lib/apiResponse";
import { calculateTotal } from "@/lib/calculateTotal";
import { endOfDay, startOfDay } from "@/lib/dates";
import { generateUnique } from "@/lib/identifiers";
import { generateDocumentNumber } from "@/lib/identifiers";
import { assertRole, assertWarehouseAction, likePattern } from "@/lib/serviceHelpers";
import { applyStockChange } from "@/services/stockService";
import type { Session } from "@/services/authService";
import type {
    CreatePurchaseOrderInput,
    ListPurchaseOrdersFilters,
    UpdatePurchaseOrderInput,
} from "@/schemas/purchaseOrder";

// purchase orders are a management function: admins and warehouse managers, who need action access on the order's warehouse
const ROLES = ["ADMIN", "WAREHOUSE_MANAGER"] as const;

const toDate = (date: string | null) => (date ? new Date(`${date}T00:00:00.000Z`) : null);

async function assertActiveWarehouse(tx: Tx, warehouseId: string) {
    const warehouse = await tx.orm.public.Warehouse.where({ id: warehouseId }).first();
    if (!warehouse) throw new NotFoundError("Warehouse not found");
    if (!warehouse.isActive) throw new ConflictError("This warehouse is no longer active");
}

async function assertActiveSupplier(tx: Tx, supplierId: string) {
    const supplier = await tx.orm.public.Supplier.where({ id: supplierId }).first();
    if (!supplier) throw new NotFoundError("Supplier not found");
    if (!supplier.isActive) throw new ConflictError("This supplier is no longer active");
}

// name, SKU, and unit price (the product's cost price) are snapshots taken when the items are saved
// every product has to be active and supplied by this order's supplier
async function buildItems(tx: Tx, supplierId: string, items: { productId: string; quantity: number }[]) {
    const ids = items.map((i) => i.productId);
    const products = await tx.orm.public.Product.where((p) => p.id.in(ids)).all();
    const byId = new Map(products.map((p) => [p.id, p]));

    return items.map((item) => {
        const product = byId.get(item.productId);
        if (!product) throw new NotFoundError("Product not found");
        if (!product.isActive) throw new ConflictError(`${product.name} is no longer active`);
        if (product.supplierId !== supplierId) {
            throw new BadRequestError(`${product.name} is not supplied by this supplier`);
        }
        return {
            productId: item.productId,
            quantity: item.quantity,
            productName: product.name,
            productSku: product.sku,
            unitPrice: product.costPrice,
        };
    });
}

async function loadOrder(tx: Tx, orderId: string, session: Session) {
    const order = await tx.orm.public.PurchaseOrder.where({ id: orderId }).first();
    if (!order) throw new NotFoundError("Purchase order not found");
    await assertWarehouseAction(session, order.warehouseId);
    return order;
}

function toOrder(o: {
    id: string;
    orderNumber: string;
    supplierId: string;
    warehouseId: string;
    status: string;
    subtotal: number;
    taxRate: number;
    taxAmount: number;
    discountRate: number;
    discountAmount: number;
    total: number;
    paidAt: Date | null;
    notes: string | null;
    expectedAt: Date | null;
    createdAt: Date;
}) {
    return {
        id: o.id,
        orderNumber: o.orderNumber,
        supplierId: o.supplierId,
        warehouseId: o.warehouseId,
        status: o.status,
        subtotal: o.subtotal,
        taxRate: o.taxRate,
        taxAmount: o.taxAmount,
        discountRate: o.discountRate,
        discountAmount: o.discountAmount,
        total: o.total,
        isPaid: o.paidAt !== null,
        notes: o.notes,
        expectedAt: o.expectedAt,
        createdAt: o.createdAt,
    };
}

// #region READ OPERATIONS

export async function listPurchaseOrders(filters: ListPurchaseOrdersFilters, session: Session) {
    assertRole(session, ...ROLES);
    const { search, status, supplierId, warehouseId, startDate, endDate, page, limit } = filters;

    let query = db.orm.public.PurchaseOrder.where({});
    if (status) query = query.where({ status });
    if (supplierId) query = query.where({ supplierId });
    if (warehouseId) query = query.where({ warehouseId });
    if (startDate) query = query.where((o) => o.createdAt.gte(startOfDay(startDate)));
    if (endDate) query = query.where((o) => o.createdAt.lte(endOfDay(endDate)));
    if (search) {
        const pattern = likePattern(search);
        query = query.where((o) => o.orderNumber.ilike(pattern));
    }

    const { total } = await query.aggregate((a) => ({ total: a.count() }));
    const rows = await query
        .orderBy([(o) => o.createdAt.desc(), (o) => o.id.desc()])
        .include("supplier")
        .include("warehouse")
        .limit(limit)
        .offset((page - 1) * limit)
        .all();

    const items = rows.map((o) => ({
        ...toOrder(o),
        supplierName: o.supplier.companyName,
        warehouseName: o.warehouse.name,
    }));
    return { items, total, page, limit };
}

export async function getPurchaseOrder(orderId: string, session: Session) {
    assertRole(session, ...ROLES);

    const order = await db.orm.public.PurchaseOrder
        .where({ id: orderId })
        .include("supplier")
        .include("warehouse")
        .first();
    if (!order) throw new NotFoundError("Purchase order not found");

    const items = await db.orm.public.PurchaseOrderItem
        .where({ purchaseOrderId: orderId })
        .orderBy([(i) => i.productName.asc(), (i) => i.id.asc()])
        .all();

    return {
        ...toOrder(order),
        supplierName: order.supplier.companyName,
        warehouseName: order.warehouse.name,
        sentAt: order.sentAt,
        sentById: order.sentById,
        approvedAt: order.approvedAt,
        receivedAt: order.receivedAt,
        receivedById: order.receivedById,
        cancelledAt: order.cancelledAt,
        cancelledById: order.cancelledById,
        paidAt: order.paidAt,
        paidById: order.paidById,
        createdById: order.createdById,
        items: items.map((i) => ({
            id: i.id,
            productId: i.productId,
            productName: i.productName,
            productSku: i.productSku,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
        })),
    };
}

// #endregion READ OPERATIONS

// #region WRITE OPERATIONS

export async function createPurchaseOrder(input: CreatePurchaseOrderInput, session: Session) {
    assertRole(session, ...ROLES);
    await assertWarehouseAction(session, input.warehouseId);

    return db.transaction(async (tx) => {
        await assertActiveSupplier(tx, input.supplierId);
        await assertActiveWarehouse(tx, input.warehouseId);

        const items = await buildItems(tx, input.supplierId, input.items);
        const totals = calculateTotal({ items, taxRate: input.taxRate, discountRate: input.discountRate });

        const orderNumber = await generateUnique(
            () => generateDocumentNumber("PO"),
            async (n) => !!(await tx.orm.public.PurchaseOrder.where({ orderNumber: n }).first())
        );

        const order = await tx.orm.public.PurchaseOrder.create({
            orderNumber,
            supplierId: input.supplierId,
            warehouseId: input.warehouseId,
            status: "DRAFT",
            ...totals,
            taxRate: input.taxRate,
            discountRate: input.discountRate,
            notes: input.notes,
            expectedAt: toDate(input.expectedAt),
            createdById: session.userId,
        });
        for (const item of items) {
            await tx.orm.public.PurchaseOrderItem.create({ purchaseOrderId: order.id, ...item });
        }
        return { id: order.id, orderNumber };
    });
}

// only a draft can be edited; providing items replaces the whole list, and totals are recalculated
export async function updatePurchaseOrder(orderId: string, input: UpdatePurchaseOrderInput, session: Session): Promise<void> {
    assertRole(session, ...ROLES);

    await db.transaction(async (tx) => {
        const order = await loadOrder(tx, orderId, session);
        if (order.status !== "DRAFT") throw new ConflictError("Only a draft purchase order can be edited");

        const supplierId = input.supplierId ?? order.supplierId;
        const warehouseId = input.warehouseId ?? order.warehouseId;

        if (input.supplierId !== undefined && input.supplierId !== order.supplierId) {
            if (!input.items) throw new BadRequestError("Provide the items again when changing the supplier");
            await assertActiveSupplier(tx, supplierId);
        }
        if (input.warehouseId !== undefined && input.warehouseId !== order.warehouseId) {
            await assertWarehouseAction(session, warehouseId);
            await assertActiveWarehouse(tx, warehouseId);
        }

        const newItems = input.items ? await buildItems(tx, supplierId, input.items) : null;
        const items = newItems ?? (await tx.orm.public.PurchaseOrderItem.where({ purchaseOrderId: orderId }).all());

        const taxRate = input.taxRate ?? order.taxRate;
        const discountRate = input.discountRate ?? order.discountRate;
        const totals = calculateTotal({ items, taxRate, discountRate });

        // the status check makes sure the order wasn't sent while this edit was being processed
        const claimed = await tx.orm.public.PurchaseOrder.where({ id: orderId, status: "DRAFT" }).update({
            supplierId,
            warehouseId,
            ...totals,
            taxRate,
            discountRate,
            ...(input.notes !== undefined && { notes: input.notes }),
            ...(input.expectedAt !== undefined && { expectedAt: toDate(input.expectedAt) }),
        });
        if (!claimed) throw new ConflictError("Only a draft purchase order can be edited");

        if (newItems) {
            await tx.orm.public.PurchaseOrderItem.where({ purchaseOrderId: orderId }).deleteAll();
            for (const item of newItems) {
                await tx.orm.public.PurchaseOrderItem.create({ purchaseOrderId: orderId, ...item });
            }
        }
    });
}

// DRAFT -> PENDING: the order has been sent to the supplier
export async function sendPurchaseOrder(orderId: string, session: Session): Promise<void> {
    assertRole(session, ...ROLES);

    await db.transaction(async (tx) => {
        await loadOrder(tx, orderId, session);

        const claimed = await tx.orm.public.PurchaseOrder.where({ id: orderId, status: "DRAFT" }).update({
            status: "PENDING",
            sentAt: new Date(),
            sentById: session.userId,
        });
        if (!claimed) throw new ConflictError("Only a draft purchase order can be sent");
    });
}

// PENDING -> APPROVED: the supplier approved it, so there's no approver on record
export async function approvePurchaseOrder(orderId: string, session: Session): Promise<void> {
    assertRole(session, ...ROLES);

    await db.transaction(async (tx) => {
        await loadOrder(tx, orderId, session);

        const claimed = await tx.orm.public.PurchaseOrder.where({ id: orderId, status: "PENDING" }).update({
            status: "APPROVED",
            approvedAt: new Date(),
        });
        if (!claimed) throw new ConflictError("Only a pending purchase order can be approved");
    });
}

/**
 * APPROVED -> RECEIVED: adds every item's quantity to the order's warehouse
 * claiming the status first means a double submit receives the order exactly once, and if adding any item fails
 * the whole thing rolls back, status included
 */
export async function receivePurchaseOrder(orderId: string, session: Session): Promise<void> {
    assertRole(session, ...ROLES);

    await db.transaction(async (tx) => {
        const order = await loadOrder(tx, orderId, session);

        const claimed = await tx.orm.public.PurchaseOrder.where({ id: orderId, status: "APPROVED" }).update({
            status: "RECEIVED",
            receivedAt: new Date(),
            receivedById: session.userId,
        });
        if (!claimed) throw new ConflictError("Only an approved purchase order can be received");

        const items = await tx.orm.public.PurchaseOrderItem.where({ purchaseOrderId: orderId }).all();
        for (const item of [...items].sort((a, b) => a.productId.localeCompare(b.productId))) {
            await applyStockChange(tx, {
                warehouseId: order.warehouseId,
                productId: item.productId,
                delta: item.quantity,
                actorId: session.userId,
                referenceType: "PURCHASE_ORDER",
                referenceId: orderId,
                reason: null,
                label: item.productName,
            });
        }
    });
}

// a draft, pending, or approved order can be cancelled; nothing has been added to stock yet
export async function cancelPurchaseOrder(orderId: string, session: Session): Promise<void> {
    assertRole(session, ...ROLES);

    await db.transaction(async (tx) => {
        await loadOrder(tx, orderId, session);

        const claimed = await tx.orm.public.PurchaseOrder
            .where({ id: orderId })
            .where((o) => o.status.in(["DRAFT", "PENDING", "APPROVED"]))
            .update({ status: "CANCELLED", cancelledAt: new Date(), cancelledById: session.userId });
        if (!claimed) throw new ConflictError("Only a draft, pending, or approved purchase order can be cancelled");
    });
}

// only a received order can be paid, and paying is final (there's no refund flow)
export async function markPurchaseOrderPaid(orderId: string, session: Session): Promise<void> {
    assertRole(session, ...ROLES);

    await db.transaction(async (tx) => {
        const order = await loadOrder(tx, orderId, session);
        if (order.status !== "RECEIVED") throw new ConflictError("Only a received purchase order can be marked as paid");
        if (order.paidAt) throw new ConflictError("This purchase order has already been paid");

        const claimed = await tx.orm.public.PurchaseOrder.where({ id: orderId, status: "RECEIVED" }).update({
            paidAt: new Date(),
            paidById: session.userId,
        });
        if (!claimed) throw new ConflictError("Only a received purchase order can be marked as paid");
    });
}

// #endregion WRITE OPERATIONS