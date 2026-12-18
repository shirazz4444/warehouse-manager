import { db, type Tx } from "@/prisma/db";
import { ConflictError, ForbiddenError, NotFoundError } from "@/lib/apiResponse";
import { calculateTotal } from "@/lib/calculateTotal";
import { endOfDay, startOfDay } from "@/lib/dates";
import { generateUnique } from "@/lib/identifiers";
import { generateDocumentNumber, generateToken } from "@/lib/identifiers";
import { assertRole, assertWarehouseAction, likePattern, viewableWarehouseIds } from "@/lib/serviceHelpers";
import { applyStockChange } from "@/services/stockService";
import type { Session } from "@/services/authService";
import type {
    ConfirmOrderInput,
    CreateOrderInput,
    ListOrdersFilters,
    PlaceOrderInput,
    UpdateOrderInput,
} from "@/schemas/salesOrder";

// orders placed by customers through the public page get this tax rate (10%, same as the old project)
// staff can adjust the discount on a pending order, but the tax rate stays as it was set
const DEFAULT_TAX_RATE = 0.1;

// sales staff and admins manage orders; managers and inventory staff can read them and fulfil the ones for their warehouses
const MANAGE_ROLES = ["ADMIN", "SALES_STAFF"] as const;
const READ_ROLES = ["ADMIN", "SALES_STAFF", "WAREHOUSE_MANAGER", "INVENTORY_STAFF"] as const;

// name, SKU, and unit price (the product's selling price) are snapshots taken when the items are saved
async function buildItems(tx: Tx, items: { productId: string; quantity: number }[]) {
    const ids = items.map((i) => i.productId);
    const products = await tx.orm.public.Product.where((p) => p.id.in(ids)).all();
    const byId = new Map(products.map((p) => [p.id, p]));

    return items.map((item) => {
        const product = byId.get(item.productId);
        if (!product) throw new NotFoundError("Product not found");
        if (!product.isActive) throw new ConflictError(`${product.name} is no longer available`);
        return {
            productId: item.productId,
            quantity: item.quantity,
            productName: product.name,
            productSku: product.sku,
            unitPrice: product.sellingPrice,
        };
    });
}

// creates a pending order with its items; shared by the public order page and staff-created orders
async function insertOrder(
    tx: Tx,
    data: {
        customerId: string;
        items: { productId: string; quantity: number }[];
        taxRate: number;
        discountRate: number;
        notes: string | null;
    }
) {
    const items = await buildItems(tx, data.items);
    const totals = calculateTotal({ items, taxRate: data.taxRate, discountRate: data.discountRate });

    const orderNumber = await generateUnique(
        () => generateDocumentNumber("SO"),
        async (n) => !!(await tx.orm.public.SalesOrder.where({ orderNumber: n }).first())
    );
    const token = await generateUnique(
        generateToken,
        async (t) => !!(await tx.orm.public.SalesOrder.where({ token: t }).first())
    );

    const order = await tx.orm.public.SalesOrder.create({
        orderNumber,
        token,
        customerId: data.customerId,
        status: "PENDING",
        ...totals,
        taxRate: data.taxRate,
        discountRate: data.discountRate,
        notes: data.notes,
    });
    for (const item of items) {
        await tx.orm.public.SalesOrderItem.create({ salesOrderId: order.id, ...item });
    }
    return { id: order.id, orderNumber, token };
}

function toOrder(o: {
    id: string;
    orderNumber: string;
    customerId: string;
    warehouseId: string | null;
    status: string;
    subtotal: number;
    taxRate: number;
    taxAmount: number;
    discountRate: number;
    discountAmount: number;
    total: number;
    notes: string | null;
    createdAt: Date;
}) {
    return {
        id: o.id,
        orderNumber: o.orderNumber,
        customerId: o.customerId,
        warehouseId: o.warehouseId,
        status: o.status,
        subtotal: o.subtotal,
        taxRate: o.taxRate,
        taxAmount: o.taxAmount,
        discountRate: o.discountRate,
        discountAmount: o.discountAmount,
        total: o.total,
        notes: o.notes,
        createdAt: o.createdAt,
    };
}

// #region PUBLIC (no login, token only)

// a customer places an order from the public page; returns the token they use to follow it
// an existing customer with the same email is reused, otherwise one is created
export async function placeOrder(input: PlaceOrderInput) {
    return db.transaction(async (tx) => {
        const email = input.customer.email.toLowerCase();

        let customer = await tx.orm.public.Customer.where({ email }).first();
        if (!customer) {
            customer = await tx.orm.public.Customer.create({
                name: input.customer.name,
                email,
                phone: input.customer.phone,
                address: input.customer.address,
            });
        }

        return insertOrder(tx, {
            customerId: customer.id,
            items: input.items,
            taxRate: DEFAULT_TAX_RATE,
            discountRate: 0,
            notes: input.notes,
        });
    });
}

// only what a customer should see: no internal ids and no staff details
export async function getOrderByToken(token: string) {
    const order = await db.orm.public.SalesOrder.where({ token }).include("customer").first();
    if (!order) throw new NotFoundError("Order not found");

    const items = await db.orm.public.SalesOrderItem
        .where({ salesOrderId: order.id })
        .orderBy([(i) => i.productName.asc(), (i) => i.id.asc()])
        .all();
    const invoice = await db.orm.public.Invoice.where({ salesOrderId: order.id }).first();

    return {
        orderNumber: order.orderNumber,
        status: order.status,
        customerName: order.customer.name,
        subtotal: order.subtotal,
        taxRate: order.taxRate,
        taxAmount: order.taxAmount,
        discountRate: order.discountRate,
        discountAmount: order.discountAmount,
        total: order.total,
        notes: order.notes,
        createdAt: order.createdAt,
        items: items.map((i) => ({
            productName: i.productName,
            productSku: i.productSku,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
        })),
        // the invoice link is only offered once it has been issued
        invoice: invoice && (invoice.status === "ISSUED" || invoice.status === "PAID")
            ? { token: invoice.token, status: invoice.status }
            : null,
    };
}

// #endregion PUBLIC

// #region READ OPERATIONS

// inventory staff only see orders assigned to their warehouses
export async function listOrders(filters: ListOrdersFilters, session: Session) {
    assertRole(session, ...READ_ROLES);
    const { search, status, customerId, warehouseId, startDate, endDate, page, limit } = filters;

    const scope = await viewableWarehouseIds(session);
    if (scope !== null && scope.length === 0) return { items: [], total: 0, page, limit };

    let query = db.orm.public.SalesOrder.where({});
    if (scope !== null) query = query.where((o) => o.warehouseId.in(scope));
    if (status) query = query.where({ status });
    if (customerId) query = query.where({ customerId });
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
        .include("customer")
        .limit(limit)
        .offset((page - 1) * limit)
        .all();

    const items = rows.map((o) => ({ ...toOrder(o), customerName: o.customer.name }));
    return { items, total, page, limit };
}

export async function getOrder(orderId: string, session: Session) {
    assertRole(session, ...READ_ROLES);

    const order = await db.orm.public.SalesOrder
        .where({ id: orderId })
        .include("customer")
        .include("invoice")
        .first();
    if (!order) throw new NotFoundError("Order not found");

    const scope = await viewableWarehouseIds(session);
    if (scope !== null && (!order.warehouseId || !scope.includes(order.warehouseId))) {
        throw new ForbiddenError("You do not have access to this order");
    }

    const items = await db.orm.public.SalesOrderItem
        .where({ salesOrderId: orderId })
        .orderBy([(i) => i.productName.asc(), (i) => i.id.asc()])
        .all();

    return {
        ...toOrder(order),
        token: order.token,
        customerName: order.customer.name,
        customerEmail: order.customer.email,
        invoiceId: order.invoice?.id ?? null,
        invoiceStatus: order.invoice?.status ?? null,
        confirmedAt: order.confirmedAt,
        confirmedById: order.confirmedById,
        fulfilledAt: order.fulfilledAt,
        fulfilledById: order.fulfilledById,
        cancelledAt: order.cancelledAt,
        cancelledById: order.cancelledById,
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

// staff create an order on behalf of an existing customer
export async function createOrder(input: CreateOrderInput, session: Session) {
    assertRole(session, ...MANAGE_ROLES);

    return db.transaction(async (tx) => {
        const customer = await tx.orm.public.Customer.where({ id: input.customerId }).first();
        if (!customer) throw new NotFoundError("Customer not found");

        return insertOrder(tx, {
            customerId: input.customerId,
            items: input.items,
            taxRate: DEFAULT_TAX_RATE,
            discountRate: input.discountRate,
            notes: input.notes,
        });
    });
}

// only a pending order can be edited; providing items replaces the whole list, and totals are recalculated
export async function updateOrder(orderId: string, input: UpdateOrderInput, session: Session): Promise<void> {
    assertRole(session, ...MANAGE_ROLES);

    await db.transaction(async (tx) => {
        const order = await tx.orm.public.SalesOrder.where({ id: orderId }).first();
        if (!order) throw new NotFoundError("Order not found");
        if (order.status !== "PENDING") throw new ConflictError("Only a pending order can be edited");

        const newItems = input.items ? await buildItems(tx, input.items) : null;
        const items = newItems ?? (await tx.orm.public.SalesOrderItem.where({ salesOrderId: orderId }).all());

        const discountRate = input.discountRate ?? order.discountRate;
        const totals = calculateTotal({ items, taxRate: order.taxRate, discountRate });

        // the status check makes sure the order wasn't confirmed while this edit was being processed
        const claimed = await tx.orm.public.SalesOrder.where({ id: orderId, status: "PENDING" }).update({
            ...totals,
            discountRate,
            ...(input.notes !== undefined && { notes: input.notes }),
        });
        if (!claimed) throw new ConflictError("Only a pending order can be edited");

        if (newItems) {
            await tx.orm.public.SalesOrderItem.where({ salesOrderId: orderId }).deleteAll();
            for (const item of newItems) {
                await tx.orm.public.SalesOrderItem.create({ salesOrderId: orderId, ...item });
            }
        }
    });
}

// PENDING -> CONFIRMED: assigns the warehouse that will fulfil the order and generates its draft invoice
// confirming doesn't reserve or deduct stock, that happens when the order is fulfilled
export async function confirmOrder(orderId: string, input: ConfirmOrderInput, session: Session): Promise<void> {
    assertRole(session, ...MANAGE_ROLES);

    await db.transaction(async (tx) => {
        const warehouse = await tx.orm.public.Warehouse.where({ id: input.warehouseId }).first();
        if (!warehouse) throw new NotFoundError("Warehouse not found");
        if (!warehouse.isActive) throw new ConflictError("This warehouse is no longer active");

        const order = await tx.orm.public.SalesOrder.where({ id: orderId }).first();
        if (!order) throw new NotFoundError("Order not found");

        const claimed = await tx.orm.public.SalesOrder.where({ id: orderId, status: "PENDING" }).update({
            status: "CONFIRMED",
            warehouseId: input.warehouseId,
            confirmedAt: new Date(),
            confirmedById: session.userId,
        });
        if (!claimed) throw new ConflictError("Only a pending order can be confirmed");

        // the invoice is an independent copy of the order's money fields
        const invoiceNumber = await generateUnique(
            () => generateDocumentNumber("INV"),
            async (n) => !!(await tx.orm.public.Invoice.where({ invoiceNumber: n }).first())
        );
        const token = await generateUnique(
            generateToken,
            async (t) => !!(await tx.orm.public.Invoice.where({ token: t }).first())
        );
        await tx.orm.public.Invoice.create({
            invoiceNumber,
            token,
            salesOrderId: order.id,
            customerId: order.customerId,
            subtotal: order.subtotal,
            taxRate: order.taxRate,
            taxAmount: order.taxAmount,
            discountRate: order.discountRate,
            discountAmount: order.discountAmount,
            total: order.total,
            amountPaid: 0,
            status: "DRAFT",
        });
    });
}

/**
 * CONFIRMED -> FULFILLED: deducts every item's quantity from the order's warehouse
 * fulfilling is an order action, so admins and sales staff can do it for any order, while warehouse managers and
 * inventory staff can only do it for orders assigned to a warehouse they're assigned to
 * claiming the status first means a double submit fulfils the order exactly once, and if any item doesn't have
 * enough stock the whole thing rolls back, status included
 */
export async function fulfillOrder(orderId: string, session: Session): Promise<void> {
    assertRole(session, ...READ_ROLES);

    await db.transaction(async (tx) => {
        const order = await tx.orm.public.SalesOrder.where({ id: orderId }).first();
        if (!order) throw new NotFoundError("Order not found");
        if (order.status !== "CONFIRMED" || !order.warehouseId) {
            throw new ConflictError("Only a confirmed order can be fulfilled");
        }

        if (session.role === "WAREHOUSE_MANAGER" || session.role === "INVENTORY_STAFF") {
            await assertWarehouseAction(session, order.warehouseId);
        }

        const claimed = await tx.orm.public.SalesOrder.where({ id: orderId, status: "CONFIRMED" }).update({
            status: "FULFILLED",
            fulfilledAt: new Date(),
            fulfilledById: session.userId,
        });
        if (!claimed) throw new ConflictError("Only a confirmed order can be fulfilled");

        const items = await tx.orm.public.SalesOrderItem.where({ salesOrderId: orderId }).all();
        for (const item of [...items].sort((a, b) => a.productId.localeCompare(b.productId))) {
            await applyStockChange(tx, {
                warehouseId: order.warehouseId,
                productId: item.productId,
                delta: -item.quantity,
                actorId: session.userId,
                referenceType: "SALES_ORDER",
                referenceId: orderId,
                reason: null,
                label: item.productName,
            });
        }
    });
}

// a pending or confirmed order can be cancelled (nothing has been deducted yet), which also voids its unpaid invoice
// an order whose invoice has been paid can't be cancelled, since there's no refund flow
export async function cancelOrder(orderId: string, session: Session): Promise<void> {
    assertRole(session, ...MANAGE_ROLES);

    await db.transaction(async (tx) => {
        const order = await tx.orm.public.SalesOrder.where({ id: orderId }).first();
        if (!order) throw new NotFoundError("Order not found");

        const invoice = await tx.orm.public.Invoice.where({ salesOrderId: orderId }).first();
        if (invoice?.status === "PAID") {
            throw new ConflictError("This order has already been paid and can no longer be cancelled");
        }

        const claimed = await tx.orm.public.SalesOrder
            .where({ id: orderId })
            .where((o) => o.status.in(["PENDING", "CONFIRMED"]))
            .update({ status: "CANCELLED", cancelledAt: new Date(), cancelledById: session.userId });
        if (!claimed) throw new ConflictError("Only a pending or confirmed order can be cancelled");

        // voiding is conditional on the invoice still being unpaid, so a customer paying at the same moment
        // makes this fail and roll back the cancellation
        if (invoice && invoice.status !== "VOID") {
            const voided = await tx.orm.public.Invoice
                .where({ id: invoice.id })
                .where((i) => i.status.in(["DRAFT", "ISSUED"]))
                .update({ status: "VOID", voidedAt: new Date(), voidedById: session.userId });
            if (!voided) throw new ConflictError("This order has already been paid and can no longer be cancelled");
        }
    });
}

// #endregion WRITE OPERATIONS