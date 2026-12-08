import type { ID, ISODateTime } from './common';

/**
 * statuses move in order (excluding CANCELLED) and cannot move backwards
 * COMPLETED and CANCELLED are considered final, and no changes can be made in these states
 * an exception to the above rules: a status change may be reverted within 24 hours of making the change
 */
export type StockTransferStatus =
    | "DRAFT"
    | "IN_PROGRESS"
    | "COMPLETED"
    | "CANCELLED";

export type StockTransferItem = {
    id: ID;
    stockTransferId: ID;
    productId: ID;
    quantity: number;
    // product name/SKU are snapshots
    productName: string;
    productSku: string;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};

export type StockTransfer = {
    id: ID;
    transferNumber: string;
    sourceWarehouseId: ID;
    destinationWarehouseId: ID;
    status: StockTransferStatus;
    items: StockTransferItem[];
    notes: string | null;
    completedAt: ISODateTime | null;
    cancelledAt: ISODateTime | null;
    createdById: ID;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};