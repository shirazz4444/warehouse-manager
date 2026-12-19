import { db } from "@/prisma/db";

// revenue is the total of paid invoices, and costs are the total of paid purchase orders; both are dated by paidAt
// the dashboard and the reports share these so that "revenue" and "costs" mean the same thing everywhere

export type DateRange = { start?: Date; end?: Date };

const EPOCH = new Date(0); // comparing against this also excludes rows where paidAt is null

// paid invoices in the range; with a warehouse, only invoices for orders that were assigned to it
export async function paidInvoices(range: DateRange = {}, warehouseId?: string) {
    let query = db.orm.public.Invoice
        .where({ status: "PAID" })
        .where((i) => i.paidAt.gte(range.start ?? EPOCH));
    if (range.end) {
        const end = range.end;
        query = query.where((i) => i.paidAt.lte(end));
    }

    if (warehouseId) {
        const orders = await db.orm.public.SalesOrder.where({ warehouseId }).select("id").all();
        const orderIds = orders.map((o) => o.id);
        if (orderIds.length === 0) return [];
        query = query.where((i) => i.salesOrderId.in(orderIds));
    }

    return query.select("total", "paidAt").all();
}

// paid purchase orders in the range, optionally for one warehouse
export async function paidPurchaseOrders(range: DateRange = {}, warehouseId?: string) {
    let query = db.orm.public.PurchaseOrder.where((o) => o.paidAt.gte(range.start ?? EPOCH));
    if (range.end) {
        const end = range.end;
        query = query.where((o) => o.paidAt.lte(end));
    }
    if (warehouseId) query = query.where({ warehouseId });

    return query.select("total", "paidAt").all();
}

export function sumTotals(rows: { total: number }[]): number {
    return rows.reduce((sum, r) => sum + r.total, 0);
}

// totals grouped by the month (YYYY-MM) they were paid in
export function totalsByMonth(rows: { total: number; paidAt: Date | null }[]): Map<string, number> {
    const totals = new Map<string, number>();
    for (const r of rows) {
        if (!r.paidAt) continue;
        const month = r.paidAt.toISOString().slice(0, 7);
        totals.set(month, (totals.get(month) ?? 0) + r.total);
    }
    return totals;
}