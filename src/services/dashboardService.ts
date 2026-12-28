import { db } from "@/prisma/db";
import { paidInvoices, paidPurchaseOrders, sumTotals, totalsByMonth } from "@/lib/financials";
import { assertRole } from "@/lib/serviceHelpers";
import { stockStatusOf } from "@/lib/stockStatus";
import type { Session } from "@/services/authService";
import type { DashboardChartsFilters } from "@/schemas/dashboard";

const ROLES = ["ADMIN", "WAREHOUSE_MANAGER"] as const;
const ALERT_LIST_SIZE = 10;

// the last N months as YYYY-MM, oldest first, ending with the current month
function lastMonths(count: number): string[] {
    const now = new Date();
    const months: string[] = [];
    for (let i = count - 1; i >= 0; i--) {
        months.push(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
    }
    return months;
}

// stock value is quantity x the product's cost price (in cents)
async function loadInventory() {
    return db.orm.public.WarehouseInventory.where({}).include("product").include("warehouse").all();
}

export async function getDashboardKpis(session: Session) {
    assertRole(session, ...ROLES);

    const [products, categories, suppliers, pendingOrders, inventory, invoices, purchaseOrders] = await Promise.all([
        db.orm.public.Product.where({}).aggregate((a) => ({ total: a.count() })),
        db.orm.public.Category.where({}).aggregate((a) => ({ total: a.count() })),
        db.orm.public.Supplier.where({ isActive: true }).aggregate((a) => ({ total: a.count() })),
        db.orm.public.PurchaseOrder.where({ status: "PENDING" }).aggregate((a) => ({ total: a.count() })),
        loadInventory(),
        paidInvoices(),
        paidPurchaseOrders(),
    ]);

    const rows = inventory.map((i) => ({
        warehouseName: i.warehouse.name,
        productName: i.product.name,
        sku: i.product.sku,
        quantity: i.quantity,
        minimumStock: i.minimumStock,
        status: stockStatusOf(i.quantity, i.minimumStock),
    }));
    const low = rows.filter((r) => r.status === "LOW").sort((a, b) => a.quantity - b.quantity);
    const out = rows.filter((r) => r.status === "OUT").sort((a, b) => a.productName.localeCompare(b.productName));

    return {
        totalProducts: products.total,
        totalCategories: categories.total,
        totalStock: inventory.reduce((sum, i) => sum + i.quantity, 0),
        inventoryValue: inventory.reduce((sum, i) => sum + i.quantity * i.product.costPrice, 0),
        totalSuppliers: suppliers.total, // active suppliers
        pendingPurchaseOrders: pendingOrders.total,
        totalRevenue: sumTotals(invoices),
        totalCosts: sumTotals(purchaseOrders),
        // low and out of stock are counted per product per warehouse, since minimum stock is set per warehouse
        lowStockCount: low.length,
        outOfStockCount: out.length,
        lowStockItems: low.slice(0, ALERT_LIST_SIZE),
        outOfStockItems: out.slice(0, ALERT_LIST_SIZE),
    };
}

export async function getDashboardCharts(filters: DashboardChartsFilters, session: Session) {
    assertRole(session, ...ROLES);

    const months = lastMonths(filters.months);
    const rangeStart = new Date(`${months[0]}-01T00:00:00.000Z`);

    const [invoices, purchaseOrders, inventory, categories, warehouses] = await Promise.all([
        paidInvoices({ start: rangeStart }),
        paidPurchaseOrders({ start: rangeStart }),
        loadInventory(),
        db.orm.public.Category.where({}).orderBy([(c) => c.name.asc(), (c) => c.id.asc()]).all(),
        db.orm.public.Warehouse.where({}).orderBy([(w) => w.name.asc(), (w) => w.id.asc()]).all(),
    ]);

    const revenueByMonth = totalsByMonth(invoices);
    const costsByMonth = totalsByMonth(purchaseOrders);
    const monthlyTrends = months.map((month) => ({
        month,
        revenue: revenueByMonth.get(month) ?? 0,
        costs: costsByMonth.get(month) ?? 0,
    }));

    const stockByCategory = categories.map((c) => {
        const rows = inventory.filter((i) => i.product.categoryId === c.id);
        return {
            categoryId: c.id,
            category: c.name,
            totalStock: rows.reduce((sum, i) => sum + i.quantity, 0),
            inventoryValue: rows.reduce((sum, i) => sum + i.quantity * i.product.costPrice, 0),
        };
    });

    const warehouseSummaries = warehouses.map((w) => {
        const rows = inventory.filter((i) => i.warehouseId === w.id);
        return {
            warehouseId: w.id,
            warehouse: w.name,
            productCount: rows.length,
            totalStock: rows.reduce((sum, i) => sum + i.quantity, 0),
            inventoryValue: rows.reduce((sum, i) => sum + i.quantity * i.product.costPrice, 0),
        };
    });

    return { monthlyTrends, stockByCategory, warehouseSummaries };
}
