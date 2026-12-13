/**
 * unless otherwise noted:
 * money values are in total cents (integer) (e.g. 2000 = $20.00)
 * dates/timestamps use ISO 8601 date-time
 */

/**
 * statuses move in order (excluding CANCELLED) and cannot move backwards
 * RECEIVED and CANCELLED are considered final, and no changes can be made in these states
 * the exception is paidAt and paidById which can only be set once the status is RECEIVED
 */
export type PurchaseOrderStatus =
    | "DRAFT" // default state
    | "PENDING" // order has been sent
    | "APPROVED" // order has been approved by the supplier
    | "RECEIVED"
    | "CANCELLED";

export type PurchaseOrderItem = {
    id: string;
    purchaseOrderId: string;
    productId: string;
    quantity: number; // # of units ordered; when the order status becomes RECEIVED, this value should be added to the warehouse's inventory for this product
    // product name/SKU and unit price are snapshots at order creation
    productName: string;
    productSku: string;
    unitPrice: number; // the costPrice of this product at the time of order
    createdAt: string;
    updatedAt: string;
};

/**
 * describes a purchase made by us to a supplier, for the purpose of stocking a warehouse
 */
export type PurchaseOrder = {
    id: string;
    orderNumber: string;
    supplierId: string;
    warehouseId: string;
    status: PurchaseOrderStatus;
    items: PurchaseOrderItem[];
    subtotal: number;
    taxRate: number; // percentage expressed as a decimal, e.g. 0.07 = 7% rate
    taxAmount: number; // (subtotal - discountAmount) * taxRate (rounded up)
    discountRate: number; // also a percentage like taxRate
    discountAmount: number; // subtotal * discountRate (rounded down)
    total: number;
    notes: string | null; // issued by us to the supplier
    expectedAt: string | null;
    // action tracking
    sentAt: string | null; // "sent" means once the order has become pending, because it has been sent to the supplier
    sentById: string | null;
    approvedAt: string | null; // no ID for this one because approval is done by the supplier
    receivedAt: string | null;
    receivedById: string | null;
    cancelledAt: string | null;
    cancelledById: string | null;
    paidAt: string | null; // paidAt and paidById should only be settable if the status is RECEIVED
    paidById: string | null;
    createdById: string;
    createdAt: string;
    updatedAt: string;
};