import { db } from "@/prisma/db";
import { or } from "@prisma/orm-postgres/orm-client";
import { NotFoundError } from "@/lib/apiResponse";
import { assertRole, likePattern } from "@/lib/serviceHelpers";
import type { Session } from "@/services/authService";
import type { CreateCustomerInput, ListCustomersFilters, UpdateCustomerInput } from "@/schemas/customer";

type StatRow = {
    status: string;
    invoice: { status: string; total: number } | null;
};

// totalOrders counts every order that wasn't cancelled, and totalSpent is the sum of paid invoices (in cents)
function statsOf(orders: StatRow[]) {
    const totalOrders = orders.filter((o) => o.status !== "CANCELLED").length;
    const totalSpent = orders.reduce((sum, o) => (o.invoice?.status === "PAID" ? sum + o.invoice.total : sum), 0);

    return { totalOrders, totalSpent };
}

function toCustomer(c: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    address: string | null;
    createdAt: Date;
}) {
    return {
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        address: c.address,
        createdAt: c.createdAt,
    };
}

// #region READ OPERATIONS

export async function listCustomers(filters: ListCustomersFilters, session: Session) {
    assertRole(session, "ADMIN", "SALES_STAFF");
    const { search, page, limit } = filters;

    let query = db.orm.public.Customer.where({});
    if (search) {
        const pattern = likePattern(search);
        query = query.where((c) => or(c.name.ilike(pattern), c.email.ilike(pattern), c.phone.ilike(pattern)));
    }

    const { total } = await query.aggregate((a) => ({ total: a.count() }));
    const rows = await query
        .orderBy([(c) => c.name.asc(), (c) => c.id.asc()])
        .limit(limit)
        .offset((page - 1) * limit)
        .all();

    const ids = rows.map((c) => c.id);
    const orders =
        ids.length > 0 ? await db.orm.public.SalesOrder.where((o) => o.customerId.in(ids)).include("invoice").all() : [];

    const items = rows.map((c) => ({
        ...toCustomer(c),
        ...statsOf(orders.filter((o) => o.customerId === c.id)),
    }));
    return { items, total, page, limit };
}

export async function getCustomer(customerId: string, session: Session) {
    assertRole(session, "ADMIN", "SALES_STAFF");

    const customer = await db.orm.public.Customer.where({ id: customerId }).first();
    if (!customer) throw new NotFoundError("Customer not found");

    const orders = await db.orm.public.SalesOrder
        .where({ customerId })
        .orderBy([(o) => o.createdAt.desc(), (o) => o.id.desc()])
        .include("invoice")
        .all();

    return {
        ...toCustomer(customer),
        ...statsOf(orders),
        orders: orders.map((o) => ({
            id: o.id,
            orderNumber: o.orderNumber,
            status: o.status,
            total: o.total,
            invoiceStatus: o.invoice?.status ?? null,
            createdAt: o.createdAt,
        })),
    };
}

// #endregion READ OPERATIONS

// #region WRITE OPERATIONS

// emails aren't unique across customers, so there's no duplicate check
export async function createCustomer(input: CreateCustomerInput, session: Session) {
    assertRole(session, "ADMIN", "SALES_STAFF");

    const customer = await db.orm.public.Customer.create({
        name: input.name,
        email: input.email.toLowerCase(),
        phone: input.phone,
        address: input.address,
    });
    return { id: customer.id };
}

export async function updateCustomer(customerId: string, input: UpdateCustomerInput, session: Session): Promise<void> {
    assertRole(session, "ADMIN", "SALES_STAFF");
    const { email, ...rest } = input;

    const customer = await db.orm.public.Customer.where({ id: customerId }).first();
    if (!customer) throw new NotFoundError("Customer not found");

    await db.orm.public.Customer.where({ id: customerId }).update({
        ...rest,
        ...(email !== undefined && { email: email.toLowerCase() }),
    });
}

// #endregion WRITE OPERATIONS