import { ID, ISODateTime } from "./common";

// describes the stock and minimumStock of a particular product in a particular warehouse
export type WarehouseInventory = {
    id: ID;
    warehouseId: ID;
    productId: ID;
    quantity: number; // amount of this product currently in stock at this warehouse
    minimumStock: number; // if the stock falls below this threshold, it should be flagged for restocking
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};