import type { ID, ISODateTime } from './common';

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
    completedById: ID | null;
    completedAt: ISODateTime | null;
    cancelledById: ID | null;
    cancelledAt: ISODateTime | null;
    createdById: ID;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};