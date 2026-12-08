import type { ID, ISODateTime } from './common';

export type StockTransactionType =
    | "IN"
    | "OUT";

export type StockReferenceType =
    | "PURCHASE_ORDER" // -> transactionType = IN
    | "SALES_ORDER" // -> transactionType = OUT
    | "STOCK_TRANSFER" // -> transactionType = either IN or OUT
    ;

/**
 * describes an actual change in inventory
 * used for recordkeeping and audits
 */
export type StockTransaction = {
    id: ID;
    warehouseId: ID;
    productId: ID;
    transactionType: StockTransactionType; // IN means stock was added, OUT means stock was removed
    referenceType: StockReferenceType; // what caused this record to be created
    referenceId: ID; // the ID of the associated object indicated by referenceType
    quantity: number; // describes the change in stock; should never be 0, and must be positive if transactionType is IN or negative if transactionType is OUT
    quantityBefore: number;
    quantityAfter: number; // quantityBefore + quantity
    actorId: ID; // whoever performed the action (e.g. marking a purchase order as received) that caused this record to be created
    createdAt: ISODateTime;
    // records are automatically created and should not be editable, so no updatedAt
};