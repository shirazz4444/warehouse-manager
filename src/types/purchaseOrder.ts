import { ID, Money, ISODateTime, Rate } from "./common";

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
    unitPrice: Money; // the costPrice of this product at the time of order
    lineTotal: Money; // unitPrice * quantity
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};

export type PurchaseOrder = {
    id: ID;
    orderNumber: string;
    supplierId: ID;
    warehouseId: ID;
    status: PurchaseOrderStatus;
    items: PurchaseOrderItem[];
    subtotal: Money;
    taxRate: Rate;
    taxAmount: Money; // the actual tax amount calculated based on the subtotal and tax rate
    discount: Money;
    total: Money;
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