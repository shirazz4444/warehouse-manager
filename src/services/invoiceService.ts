import { db, type Tx } from "@/prisma/db";
import { ConflictError, NotFoundError } from "@/lib/apiResponse";
import { endOfDay, startOfDay } from "@/lib/dates";
import { assertRole, likePattern } from "@/lib/serviceHelpers";
import type { Session } from "@/services/authService";
import type { ListInvoicesFilters, PayInvoiceInput } from "@/schemas/invoice";

const ROLES = ["ADMIN", "SALES_STAFF"] as const;

/*
* payments are mocked: this just records the invoice as paid in full
* claiming the status first means a double submit pays the invoice exactly once
* NOTE: public routes were cut from this project, so this goes unused
*/
async function settleInvoice(
    tx: Tx,
    invoice: { id: string; total: number },
    input: PayInvoiceInput
): Promise<void> {
    const claimed = await tx.orm.public.Invoice.where({ id: invoice.id, status: "ISSUED" }).update({
        status: "PAID",
        paymentMethod: input.paymentMethod,
        amountPaid: invoice.total,
        paidAt: new Date(),
        ...(input.notes !== undefined && { notes: input.notes }),
    });
    if (!claimed) throw new ConflictError("Only an issued invoice can be paid");
}

function toInvoice(i: {
    id: string;
    invoiceNumber: string;
    salesOrderId: string;
    customerId: string;
    subtotal: number;
    taxRate: number;
    taxAmount: number;
    discountRate: number;
    discountAmount: number;
    total: number;
    amountPaid: number;
    status: string;
    paymentMethod: string | null;
    notes: string | null;
    createdAt: Date;
}) {
    return {
        id: i.id,
        invoiceNumber: i.invoiceNumber,
        salesOrderId: i.salesOrderId,
        customerId: i.customerId,
        subtotal: i.subtotal,
        taxRate: i.taxRate,
        taxAmount: i.taxAmount,
        discountRate: i.discountRate,
        discountAmount: i.discountAmount,
        total: i.total,
        amountPaid: i.amountPaid,
        status: i.status,
        paymentMethod: i.paymentMethod,
        notes: i.notes,
        createdAt: i.createdAt,
    };
}

// #region PUBLIC (no login, token only)

/*
* drafts aren't visible to customers; they only see an invoice once it has been issued
* NOTE: public routes were cut from this project, so this goes unused
*/
export async function getInvoiceByToken(token: string) {
    const invoice = await db.orm.public.Invoice.where({ token }).include("customer").include("salesOrder").first();
    if (!invoice || invoice.status === "DRAFT") throw new NotFoundError("Invoice not found");

    const items = await db.orm.public.SalesOrderItem
        .where({ salesOrderId: invoice.salesOrderId })
        .orderBy([(i) => i.productName.asc(), (i) => i.id.asc()])
        .all();

    return {
        invoiceNumber: invoice.invoiceNumber,
        orderNumber: invoice.salesOrder.orderNumber,
        status: invoice.status,
        customerName: invoice.customer.name,
        subtotal: invoice.subtotal,
        taxRate: invoice.taxRate,
        taxAmount: invoice.taxAmount,
        discountRate: invoice.discountRate,
        discountAmount: invoice.discountAmount,
        total: invoice.total,
        amountPaid: invoice.amountPaid,
        paymentMethod: invoice.paymentMethod,
        issuedAt: invoice.issuedAt,
        paidAt: invoice.paidAt,
        items: items.map((i) => ({
            productName: i.productName,
            productSku: i.productSku,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
        })),
    };
}

export async function payInvoiceByToken(token: string, input: PayInvoiceInput): Promise<void> {
    await db.transaction(async (tx) => {
        const invoice = await tx.orm.public.Invoice.where({ token }).first();
        if (!invoice || invoice.status === "DRAFT") throw new NotFoundError("Invoice not found");
        if (invoice.status === "PAID") throw new ConflictError("This invoice has already been paid");
        if (invoice.status === "VOID") throw new ConflictError("This invoice is no longer valid");

        await settleInvoice(tx, invoice, input);
    });
}

// #endregion PUBLIC

// #region READ OPERATIONS

export async function listInvoices(filters: ListInvoicesFilters, session: Session) {
    assertRole(session, ...ROLES);
    const { search, status, customerId, startDate, endDate, page, limit } = filters;

    let query = db.orm.public.Invoice.where({});
    if (status) query = query.where({ status });
    if (customerId) query = query.where({ customerId });
    if (startDate) query = query.where((i) => i.createdAt.gte(startOfDay(startDate)));
    if (endDate) query = query.where((i) => i.createdAt.lte(endOfDay(endDate)));
    if (search) {
        const pattern = likePattern(search);
        query = query.where((i) => i.invoiceNumber.ilike(pattern));
    }

    const { total } = await query.aggregate((a) => ({ total: a.count() }));
    const rows = await query
        .orderBy([(i) => i.createdAt.desc(), (i) => i.id.desc()])
        .include("customer")
        .limit(limit)
        .offset((page - 1) * limit)
        .all();

    const items = rows.map((i) => ({ ...toInvoice(i), customerName: i.customer.name }));
    return { items, total, page, limit };
}

export async function getInvoice(invoiceId: string, session: Session) {
    assertRole(session, ...ROLES);

    const invoice = await db.orm.public.Invoice
        .where({ id: invoiceId })
        .include("customer")
        .include("salesOrder")
        .first();
    if (!invoice) throw new NotFoundError("Invoice not found");

    const items = await db.orm.public.SalesOrderItem
        .where({ salesOrderId: invoice.salesOrderId })
        .orderBy([(i) => i.productName.asc(), (i) => i.id.asc()])
        .all();

    return {
        ...toInvoice(invoice),
        token: invoice.token,
        orderNumber: invoice.salesOrder.orderNumber,
        customerName: invoice.customer.name,
        customerEmail: invoice.customer.email,
        issuedAt: invoice.issuedAt,
        issuedById: invoice.issuedById,
        paidAt: invoice.paidAt,
        voidedAt: invoice.voidedAt,
        voidedById: invoice.voidedById,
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

// DRAFT -> ISSUED: from here the customer can see the invoice and pay it
export async function issueInvoice(invoiceId: string, session: Session): Promise<void> {
    assertRole(session, ...ROLES);

    await db.transaction(async (tx) => {
        const invoice = await tx.orm.public.Invoice.where({ id: invoiceId }).first();
        if (!invoice) throw new NotFoundError("Invoice not found");

        const claimed = await tx.orm.public.Invoice.where({ id: invoiceId, status: "DRAFT" }).update({
            status: "ISSUED",
            issuedAt: new Date(),
            issuedById: session.userId,
        });
        if (!claimed) throw new ConflictError("Only a draft invoice can be issued");
    });
}

// staff mark an issued invoice as paid (e.g. the customer paid in person)
export async function markInvoicePaid(invoiceId: string, input: PayInvoiceInput, session: Session): Promise<void> {
    assertRole(session, ...ROLES);

    await db.transaction(async (tx) => {
        const invoice = await tx.orm.public.Invoice.where({ id: invoiceId }).first();
        if (!invoice) throw new NotFoundError("Invoice not found");

        await settleInvoice(tx, invoice, input);
    });
}

// a draft or issued invoice can be voided; a paid one can't, since there's no refund flow
export async function voidInvoice(invoiceId: string, session: Session): Promise<void> {
    assertRole(session, ...ROLES);

    await db.transaction(async (tx) => {
        const invoice = await tx.orm.public.Invoice.where({ id: invoiceId }).first();
        if (!invoice) throw new NotFoundError("Invoice not found");

        const claimed = await tx.orm.public.Invoice
            .where({ id: invoiceId })
            .where((i) => i.status.in(["DRAFT", "ISSUED"]))
            .update({ status: "VOID", voidedAt: new Date(), voidedById: session.userId });
        if (!claimed) throw new ConflictError("Only a draft or issued invoice can be voided");
    });
}

// #endregion WRITE OPERATIONS