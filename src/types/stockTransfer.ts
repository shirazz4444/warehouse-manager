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
    id: string;
    stockTransferId: string;
    productId: string;
    quantity: number; // # of units being transferred; when the order status becomes COMPLETED, respectively add/deduct this value to/from the destination/source warehouse inventories
    // product name/SKU are snapshots
    productName: string;
    productSku: string;
    createdAt: string;
    updatedAt: string;
};

/**
 * product stock may be transferred between warehouses
 * this object defines the details included/required for that to take place
 */
export type StockTransfer = {
    id: string;
    transferNumber: string;
    sourceWarehouseId: string;
    destinationWarehouseId: string;
    status: StockTransferStatus;
    items: StockTransferItem[];
    notes: string | null;
    // action tracking
    startedAt: string | null; // "start" means when the status became IN_PROGRESS
    startedById: string | null;
    completedAt: string | null;
    completedById: string | null;
    cancelledAt: string | null;
    cancelledById: string | null;
    createdById: string;
    createdAt: string;
    updatedAt: string;
};