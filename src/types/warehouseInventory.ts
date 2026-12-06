import { ID, ISODateTime, Money } from "./common";

// describes the stock and minimumStock of a particular product in a particular warehouse
export type WarehouseInventory = {
    id: ID;
    warehouseId: ID;
    productId: ID;
    quantity: number; // amount of this product currently in stock at this warehouse
    minimumStock: number; // if the stock falls below this threshold, it should be flagged for restocking
    costPrice: Money; // how much it costs per unit to stock this product at this warehouse
    sellingPrice: Money; // how much it is sold for per unit at this warehouse
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};