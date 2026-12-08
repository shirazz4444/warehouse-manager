import type { ID, ISODateTime } from './common';

/**
 * statuses move in order (excluding CANCELLED) and cannot move backwards
 * COMPLETED and CANCELLED are considered final, and no changes can be made in these states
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
    // action tracking
    startedAt: ISODateTime | null; // "start" means when the status became IN_PROGRESS
    startedById: ID | null;
    completedAt: ISODateTime | null;
    completedById: ID | null;
    cancelledAt: ISODateTime | null;
    cancelledById: ID | null;
    createdById: ID;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};