export type StockStatus = "OUT" | "LOW" | "OK";

// out means nothing is left; low means at or below the minimum threshold (a minimum of 0 never counts as low)
export function stockStatusOf(quantity: number, minimumStock: number): StockStatus {
    if (quantity === 0) return "OUT";
    return quantity <= minimumStock ? "LOW" : "OK";
}