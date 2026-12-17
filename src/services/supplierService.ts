import { db } from "@/prisma/db";
import { or } from "@prisma/orm-postgres/orm-client";
import { ConflictError, NotFoundError } from "@/lib/apiResponse";
import { assertRole, likePattern } from "@/lib/serviceHelpers";
import type { Session } from "@/services/authService";
import type { CreateSupplierInput, ListSuppliersFilters, UpdateSupplierInput } from "@/schemas/supplier";

// the outstanding balance is the total of every received purchase order that hasn't been paid yet (in cents)
function outstandingBalanceOf(orders: { status: string; total: number; paidAt: Date | null }[]): number {
    return orders.reduce((sum, o) => (o.status === "RECEIVED" && !o.paidAt ? sum + o.total : sum), 0);
}

function toSupplier(s: {
    id: string;
    companyName: string;
    contactPerson: string;
    email: string;
    phone: string;
    address: string;
    isActive: boolean;
    createdAt: Date;
}) {
    return {
        id: s.id,
        companyName: s.companyName,
        contactPerson: s.contactPerson,
        email: s.email,
        phone: s.phone,
        address: s.address,
        isActive: s.isActive,
        createdAt: s.createdAt,
    };
}

// #region READ OPERATIONS

export async function listSuppliers(filters: ListSuppliersFilters, session: Session) {
    assertRole(session, "ADMIN", "WAREHOUSE_MANAGER");
    const { search, isActive, page, limit } = filters;

    let query = db.orm.public.Supplier.where({});
    if (isActive !== undefined) query = query.where({ isActive });
    if (search) {
        const pattern = likePattern(search);
        query = query.where((s) =>
            or(s.companyName.ilike(pattern), s.contactPerson.ilike(pattern), s.email.ilike(pattern))
        );
    }

    const { total } = await query.aggregate((a) => ({ total: a.count() }));
    const rows = await query
        .orderBy([(s) => s.companyName.asc(), (s) => s.id.asc()])
        .limit(limit)
        .offset((page - 1) * limit)
        .all();

    const ids = rows.map((s) => s.id);
    const received =
        ids.length > 0
            ? await db.orm.public.PurchaseOrder.where((o) => o.supplierId.in(ids)).where({ status: "RECEIVED" }).all()
            : [];

    const items = rows.map((s) => ({
        ...toSupplier(s),
        outstandingBalance: outstandingBalanceOf(received.filter((o) => o.supplierId === s.id)),
    }));
    return { items, total, page, limit };
}

export async function getSupplier(supplierId: string, session: Session) {
    assertRole(session, "ADMIN", "WAREHOUSE_MANAGER");

    const supplier = await db.orm.public.Supplier.where({ id: supplierId }).first();
    if (!supplier) throw new NotFoundError("Supplier not found");

    const [products, orders] = await Promise.all([
        db.orm.public.Product
            .where({ supplierId })
            .orderBy([(p) => p.name.asc(), (p) => p.id.asc()])
            .all(),
        db.orm.public.PurchaseOrder
            .where({ supplierId })
            .orderBy([(o) => o.createdAt.desc(), (o) => o.id.desc()])
            .all(),
    ]);

    return {
        ...toSupplier(supplier),
        outstandingBalance: outstandingBalanceOf(orders),
        // every product mapped to this supplier
        products: products.map((p) => ({
            id: p.id,
            name: p.name,
            sku: p.sku,
            costPrice: p.costPrice,
            isActive: p.isActive,
        })),
        // purchase history, newest first
        purchaseOrders: orders.map((o) => ({
            id: o.id,
            orderNumber: o.orderNumber,
            status: o.status,
            total: o.total,
            isPaid: o.paidAt !== null,
            receivedAt: o.receivedAt,
            paidAt: o.paidAt,
            createdAt: o.createdAt,
        })),
    };
}

// #endregion READ OPERATIONS

// #region WRITE OPERATIONS

export async function createSupplier(input: CreateSupplierInput, session: Session) {
    assertRole(session, "ADMIN");

    const supplier = await db.orm.public.Supplier.create({
        companyName: input.companyName,
        contactPerson: input.contactPerson,
        email: input.email.toLowerCase(),
        phone: input.phone,
        address: input.address,
        isActive: true,
    });
    return { id: supplier.id };
}

export async function updateSupplier(supplierId: string, input: UpdateSupplierInput, session: Session): Promise<void> {
    assertRole(session, "ADMIN");
    const { email, ...rest } = input;

    await db.transaction(async (tx) => {
        const supplier = await tx.orm.public.Supplier.where({ id: supplierId }).first();
        if (!supplier) throw new NotFoundError("Supplier not found");

        // a supplier can't be deactivated while it has open purchase orders
        if (input.isActive === false && supplier.isActive) {
            const openOrder = await tx.orm.public.PurchaseOrder
                .where({ supplierId })
                .where((o) => o.status.in(["DRAFT", "PENDING", "APPROVED"]))
                .first();
            if (openOrder) {
                throw new ConflictError("This supplier has open purchase orders. Receive or cancel them first");
            }
        }

        await tx.orm.public.Supplier.where({ id: supplierId }).update({
            ...rest,
            ...(email !== undefined && { email: email.toLowerCase() }),
        });
    });
}

// #endregion WRITE OPERATIONS