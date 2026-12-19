import { db } from "@/prisma/db";
import { BadRequestError, NotFoundError } from "@/lib/apiResponse";
import type { Report } from "@/lib/csv";
import { addDays, calendarDays, monthStart, nextMonthStart, today } from "@/lib/dates";
import { endOfDay, startOfDay } from "@/lib/dates";
import { paidInvoices, paidPurchaseOrders, sumTotals, totalsByMonth } from "@/lib/financials";
import { assertRole } from "@/lib/serviceHelpers";
import { stockStatusOf } from "@/lib/stockStatus";
import type { Session } from "@/services/authService";
import type { PeriodReportFilters, StockReportFilters } from "@/schemas/report";

const ROLES = ["ADMIN", "WAREHOUSE_MANAGER"] as const;
const MAX_RANGE_DAYS = 366;

// validates the warehouse filter (if any) and returns the warehouse so reports can name it
async function resolveWarehouse(warehouseId: string | undefined) {
    if (!warehouseId) return null;
    const warehouse = await db.orm.public.Warehouse.where({ id: warehouseId }).first();
    if (!warehouse) throw new NotFoundError("Warehouse not found");
    return warehouse;
}

function resolveRange(filters: { startDate?: string; endDate?: string }, defaultStart: (end: string) => string) {
    const end = filters.endDate ?? today();
    const start = filters.startDate ?? defaultStart(end);
    if (start > end) throw new BadRequestError("The start date must be on or before the end date");
    if (calendarDays(start, end) > MAX_RANGE_DAYS) {
        throw new BadRequestError(`The date range cannot be longer than ${MAX_RANGE_DAYS} days`);
    }
    return { start, end };
}

const last30Days = (end: string) => addDays(end, -29);

// the first day of the month 11 months before the end date, so the default monthly report covers 12 months
function twelveMonthsBack(end: string): string {
    const d = new Date(`${end}T00:00:00.000Z`);
    d.setUTCMonth(d.getUTCMonth() - 11);
    return monthStart(d.toISOString().slice(0, 10));
}

// #region STOCK REPORTS (current state, no date range)

// what the stock on hand is worth at cost price, one row per product (summed across warehouses unless one is chosen)
export async function getInventoryValuationReport(filters: StockReportFilters, session: Session): Promise<Report> {
    assertRole(session, ...ROLES);
    const warehouse = await resolveWarehouse(filters.warehouseId);

    let query = db.orm.public.WarehouseInventory.where({});
    if (warehouse) query = query.where({ warehouseId: warehouse.id });
    const [inventory, categories] = await Promise.all([
        query.include("product").all(),
        db.orm.public.Category.where({}).all(),
    ]);
    const categoryName = new Map(categories.map((c) => [c.id, c.name]));

    const byProduct = new Map<string, { sku: string; product: string; category: string; quantity: number; unitCost: number }>();
    for (const i of inventory) {
        const existing = byProduct.get(i.productId);
        if (existing) {
            existing.quantity += i.quantity;
        } else {
            byProduct.set(i.productId, {
                sku: i.product.sku,
                product: i.product.name,
                category: categoryName.get(i.product.categoryId) ?? "",
                quantity: i.quantity,
                unitCost: i.product.costPrice,
            });
        }
    }

    const rows = [...byProduct.values()]
        .map((p) => ({ ...p, value: p.quantity * p.unitCost }))
        .sort((a, b) => a.product.localeCompare(b.product));

    return {
        columns: [
            { key: "sku", label: "SKU" },
            { key: "product", label: "Product" },
            { key: "category", label: "Category" },
            { key: "quantity", label: "Quantity" },
            { key: "unitCost", label: "Unit Cost", money: true },
            { key: "value", label: "Stock Value", money: true },
        ],
        rows,
        summary: {
            warehouse: warehouse?.name ?? "All warehouses",
            products: rows.length,
            totalQuantity: rows.reduce((sum, r) => sum + r.quantity, 0),
            totalValue: rows.reduce((sum, r) => sum + r.value, 0),
        },
    };
}

// every product in a warehouse that is low or out of stock, out of stock first
export async function getLowStockReport(filters: StockReportFilters, session: Session): Promise<Report> {
    assertRole(session, ...ROLES);
    const warehouse = await resolveWarehouse(filters.warehouseId);

    let query = db.orm.public.WarehouseInventory.where({});
    if (warehouse) query = query.where({ warehouseId: warehouse.id });
    const inventory = await query.include("product").include("warehouse").all();

    const rows = inventory
        .map((i) => ({ i, status: stockStatusOf(i.quantity, i.minimumStock) }))
        .filter((r) => r.status !== "OK")
        .map(({ i, status }) => ({
            warehouse: i.warehouse.name,
            sku: i.product.sku,
            product: i.product.name,
            quantity: i.quantity,
            minimumStock: i.minimumStock,
            shortfall: Math.max(0, i.minimumStock - i.quantity),
            status: status === "OUT" ? "Out of stock" : "Low stock",
        }))
        .sort((a, b) => a.status.localeCompare(b.status) * -1 || a.product.localeCompare(b.product) || a.warehouse.localeCompare(b.warehouse));

    return {
        columns: [
            { key: "warehouse", label: "Warehouse" },
            { key: "sku", label: "SKU" },
            { key: "product", label: "Product" },
            { key: "quantity", label: "Quantity" },
            { key: "minimumStock", label: "Minimum Stock" },
            { key: "shortfall", label: "Shortfall" },
            { key: "status", label: "Status" },
        ],
        rows,
        summary: {
            warehouse: warehouse?.name ?? "All warehouses",
            outOfStock: rows.filter((r) => r.status === "Out of stock").length,
            lowStock: rows.filter((r) => r.status === "Low stock").length,
        },
    };
}

// one row per warehouse
export async function getWarehouseStockReport(filters: StockReportFilters, session: Session): Promise<Report> {
    assertRole(session, ...ROLES);
    const warehouse = await resolveWarehouse(filters.warehouseId);

    let warehouseQuery = db.orm.public.Warehouse.where({});
    if (warehouse) warehouseQuery = warehouseQuery.where({ id: warehouse.id });
    const [warehouses, inventory] = await Promise.all([
        warehouseQuery.orderBy([(w) => w.name.asc(), (w) => w.id.asc()]).all(),
        db.orm.public.WarehouseInventory.where({}).include("product").all(),
    ]);

    const rows = warehouses.map((w) => {
        const stock = inventory.filter((i) => i.warehouseId === w.id);
        return {
            warehouse: w.name,
            products: stock.length,
            totalUnits: stock.reduce((sum, i) => sum + i.quantity, 0),
            inventoryValue: stock.reduce((sum, i) => sum + i.quantity * i.product.costPrice, 0),
            alerts: stock.filter((i) => stockStatusOf(i.quantity, i.minimumStock) !== "OK").length,
        };
    });

    return {
        columns: [
            { key: "warehouse", label: "Warehouse" },
            { key: "products", label: "Products Stocked" },
            { key: "totalUnits", label: "Total Units" },
            { key: "inventoryValue", label: "Inventory Value", money: true },
            { key: "alerts", label: "Low/Out of Stock Items" },
        ],
        rows,
        summary: {
            warehouses: rows.length,
            totalUnits: rows.reduce((sum, r) => sum + r.totalUnits, 0),
            totalValue: rows.reduce((sum, r) => sum + r.inventoryValue, 0),
        },
    };
}

// #endregion STOCK REPORTS

// #region PERIOD REPORTS (activity over a date range)

// fulfilled orders only, by the date they were fulfilled
export async function getProductSalesReport(filters: PeriodReportFilters, session: Session): Promise<Report> {
    assertRole(session, ...ROLES);
    const { start, end } = resolveRange(filters, last30Days);
    const warehouse = await resolveWarehouse(filters.warehouseId);

    let query = db.orm.public.SalesOrder
        .where({ status: "FULFILLED" })
        .where((o) => o.fulfilledAt.gte(startOfDay(start)))
        .where((o) => o.fulfilledAt.lte(endOfDay(end)));
    if (warehouse) query = query.where({ warehouseId: warehouse.id });
    const orders = await query.select("id").all();

    const orderIds = orders.map((o) => o.id);
    const items = orderIds.length > 0 ? await db.orm.public.SalesOrderItem.where((i) => i.salesOrderId.in(orderIds)).all() : [];

    const byProduct = new Map<string, { sku: string; product: string; unitsSold: number; revenue: number }>();
    for (const i of items) {
        const existing = byProduct.get(i.productId) ?? { sku: i.productSku, product: i.productName, unitsSold: 0, revenue: 0 };
        existing.unitsSold += i.quantity;
        existing.revenue += i.quantity * i.unitPrice;
        byProduct.set(i.productId, existing);
    }
    const rows = [...byProduct.values()].sort((a, b) => b.revenue - a.revenue || a.product.localeCompare(b.product));

    return {
        columns: [
            { key: "sku", label: "SKU" },
            { key: "product", label: "Product" },
            { key: "unitsSold", label: "Units Sold" },
            { key: "revenue", label: "Sales", money: true },
        ],
        rows,
        summary: {
            startDate: start,
            endDate: end,
            warehouse: warehouse?.name ?? "All warehouses",
            ordersFulfilled: orders.length,
            unitsSold: rows.reduce((sum, r) => sum + r.unitsSold, 0),
            sales: rows.reduce((sum, r) => sum + r.revenue, 0),
            basis: "Line totals before tax and discount",
        },
    };
}

// received purchase orders only, by the date they were received
export async function getSupplierPurchaseReport(filters: PeriodReportFilters, session: Session): Promise<Report> {
    assertRole(session, ...ROLES);
    const { start, end } = resolveRange(filters, last30Days);
    const warehouse = await resolveWarehouse(filters.warehouseId);

    let query = db.orm.public.PurchaseOrder
        .where({ status: "RECEIVED" })
        .where((o) => o.receivedAt.gte(startOfDay(start)))
        .where((o) => o.receivedAt.lte(endOfDay(end)));
    if (warehouse) query = query.where({ warehouseId: warehouse.id });
    const [orders, suppliers] = await Promise.all([query.all(), db.orm.public.Supplier.where({}).all()]);
    const supplierName = new Map(suppliers.map((s) => [s.id, s.companyName]));

    const bySupplier = new Map<string, { supplier: string; orders: number; totalPurchased: number; paid: number; outstanding: number }>();
    for (const o of orders) {
        const existing = bySupplier.get(o.supplierId) ?? {
            supplier: supplierName.get(o.supplierId) ?? "",
            orders: 0,
            totalPurchased: 0,
            paid: 0,
            outstanding: 0,
        };
        existing.orders += 1;
        existing.totalPurchased += o.total;
        if (o.paidAt) existing.paid += o.total;
        else existing.outstanding += o.total;
        bySupplier.set(o.supplierId, existing);
    }
    const rows = [...bySupplier.values()].sort((a, b) => b.totalPurchased - a.totalPurchased || a.supplier.localeCompare(b.supplier));

    return {
        columns: [
            { key: "supplier", label: "Supplier" },
            { key: "orders", label: "Orders Received" },
            { key: "totalPurchased", label: "Total Purchased", money: true },
            { key: "paid", label: "Paid", money: true },
            { key: "outstanding", label: "Outstanding", money: true },
        ],
        rows,
        summary: {
            startDate: start,
            endDate: end,
            warehouse: warehouse?.name ?? "All warehouses",
            orders: rows.reduce((sum, r) => sum + r.orders, 0),
            totalPurchased: rows.reduce((sum, r) => sum + r.totalPurchased, 0),
            outstanding: rows.reduce((sum, r) => sum + r.outstanding, 0),
        },
    };
}

// revenue (paid invoices) against costs (paid purchase orders) for each month, using the same definitions as the dashboard
export async function getMonthlyReport(filters: PeriodReportFilters, session: Session): Promise<Report> {
    assertRole(session, ...ROLES);
    const { start, end } = resolveRange(filters, twelveMonthsBack);
    const warehouse = await resolveWarehouse(filters.warehouseId);

    const range = { start: startOfDay(start), end: endOfDay(end) };
    const [invoices, purchaseOrders] = await Promise.all([
        paidInvoices(range, warehouse?.id),
        paidPurchaseOrders(range, warehouse?.id),
    ]);
    const revenueByMonth = totalsByMonth(invoices);
    const costsByMonth = totalsByMonth(purchaseOrders);

    const months: string[] = [];
    for (let d = monthStart(start); d <= end; d = nextMonthStart(d)) months.push(d.slice(0, 7));

    const rows = months.map((month) => {
        const revenue = revenueByMonth.get(month) ?? 0;
        const costs = costsByMonth.get(month) ?? 0;
        return { month, revenue, costs, net: revenue - costs };
    });

    return {
        columns: [
            { key: "month", label: "Month" },
            { key: "revenue", label: "Revenue", money: true },
            { key: "costs", label: "Costs", money: true },
            { key: "net", label: "Net", money: true },
        ],
        rows,
        summary: {
            startDate: start,
            endDate: end,
            warehouse: warehouse?.name ?? "All warehouses",
            revenue: sumTotals(invoices),
            costs: sumTotals(purchaseOrders),
            net: sumTotals(invoices) - sumTotals(purchaseOrders),
            basis: "Revenue is paid invoices and costs are paid purchase orders, by payment date",
        },
    };
}

// #endregion PERIOD REPORTS