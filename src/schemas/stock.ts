import { z } from "zod";

const id = z.string().min(1);
const reason = z.string().trim().min(1, "A reason is required").max(500);

// stock-in and stock-out both take a positive quantity; the direction comes from which one is called
export const stockOperationSchema = z.object({
    warehouseId: id,
    productId: id,
    quantity: z.number().int().positive(),
    reason,
});

export type StockOperationInput = z.infer<typeof stockOperationSchema>;

// an adjustment sets stock to the counted quantity, and the service works out the difference
export const stockAdjustmentSchema = z.object({
    warehouseId: id,
    productId: id,
    newQuantity: z.number().int().nonnegative(),
    reason,
});

export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;

export const setMinimumStockSchema = z.object({
    warehouseId: id,
    productId: id,
    minimumStock: z.number().int().nonnegative(),
});

export type SetMinimumStockInput = z.infer<typeof setMinimumStockSchema>;

// "alert" means low or out of stock
export const listInventorySchema = z.object({
    warehouseId: z.string().optional(),
    productId: z.string().optional(),
    search: z.string().trim().min(1).optional(),
    status: z.enum(["low", "out", "alert"]).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListInventoryFilters = z.infer<typeof listInventorySchema>;

export const listStockTransactionsSchema = z.object({
    warehouseId: z.string().optional(),
    productId: z.string().optional(),
    referenceType: z.enum(["MANUAL", "PURCHASE_ORDER", "SALES_ORDER", "STOCK_TRANSFER"]).optional(),
    transactionType: z.enum(["IN", "OUT"]).optional(),
    startDate: z.iso.date().optional(),
    endDate: z.iso.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListStockTransactionsFilters = z.infer<typeof listStockTransactionsSchema>;