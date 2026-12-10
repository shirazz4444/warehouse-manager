import { ID, ISODateTime } from "./common";
/**
 * unless otherwise noted:
 * money values are in total cents (e.g. 2000 = $20.00)
 * dates/timestamps use ISO 8601 date-time
 */

/**
 * statuses move in order (excluding CANCELLED) and cannot move backwards
 * RECEIVED and CANCELLED are considered final, and no changes can be made in these states
 * cancellation can be performed by both us and the supplier
 */
export type PurchaseOrderStatus =
    | "DRAFT" // default state
    | "PENDING" // order has been sent
    | "APPROVED" // order has been approved by the supplier
    | "RECEIVED"
    | "CANCELLED"; // both us and the supplier may cancel an order

export type PurchaseOrderItem = {
    id: ID;
    purchaseOrderId: ID;
    productId: ID;
    quantity: number; // # of units ordered
    // product name/SKU and unit price are snapshots at order creation
    productName: string;
    productSku: string;
    unitPrice: string; // the costPrice of this product at the time of order
    lineTotal: string; // unitPrice * quantity
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};

/**
 * describes a purchase made by us to a supplier, for the purpose of stocking a warehouse
 */
export type PurchaseOrder = {
    id: ID;
    orderNumber: string;
    supplierId: ID;
    warehouseId: ID;
    status: PurchaseOrderStatus;
    items: PurchaseOrderItem[];
    subtotal: string;
    taxRate: number; // percentage expressed as a decimal, e.g. 0.07 = 7% rate
    taxAmount: string; // the actual tax amount calculated based on the subtotal and tax rate
    discount: string;
    total: string;
    notes: string | null; // issued by us to the supplier
    expectedAt: ISODateTime | null;
    // action tracking
    sentAt: ISODateTime | null; // "sent" means once the order has become pending, because it has been sent to the supplier
    sentById: ID | null;
    approvedAt: ISODateTime | null; // no ID for this one because approval is done by the supplier
    receivedAt: ISODateTime | null;
    receivedById: ID | null;
    cancelledAt: ISODateTime | null;
    cancelledById: ID | null;
    createdById: ID;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};