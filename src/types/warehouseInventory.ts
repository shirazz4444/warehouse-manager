/**
 * describes the stock (quantity) and minimumStock of a particular product in a particular warehouse
 */
export type WarehouseInventory = {
    id: string;
    warehouseId: string;
    productId: string;
    quantity: number; // amount of this product currently in stock at this warehouse
    minimumStock: number; // if the stock falls below this threshold, it should be flagged for restocking
    createdAt: string;
    updatedAt: string;
};