import { ID, ISODate, Money } from "./common";

// describes the stock and minimumStock of a particular product in a particular warehouse
export type warehouseInventory = {
    id: ID;
    warehouseId: ID;
    productId: ID;
    stock: number;
    minimumStock: number; // if the stock falls below this threshold, it should be flagged for restocking; 0 means to no longer restock (discontinue the product at this warehouse)
    costPrice: Money; // how much it costs per unit to stock this product at this warehouse
    sellingPrice: Money; // how much it is sold for per unit at this warehouse
    createdAt: ISODate;
    updatedAt: ISODate;
};