import { ID, Money, ISODateTime, Rate } from "./common";

/**
 * statuses move in order (excluding CANCELLED) and cannot move backwards
 * RECEIVED and CANCELLED are considered final, and no changes can be made in these states
 * an exception to the above rules: a status change may be reverted within 24 hours of making the change
 * cancellation can be performed by both us and the supplier
 */
export type PurchaseOrderStatus =
    | "DRAFT"
    | "PENDING"
    | "APPROVED"
    | "RECEIVED"
    | "CANCELLED"; // both us and the supplier may cancel an order

export type PurchaseOrderItem = {
    id: ID;
    purchaseOrderId: ID;
    productId: ID;
    quantity: number; // # of units ordered
    receivedQuantity: number; // actual # of units received (sometimes suppliers may provide shipments in multiple batches, or even just mess up and ship the wrong quantity)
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
    approvedAt: ISODateTime | null;
    receivedAt: ISODateTime | null;
    cancelledAt: ISODateTime | null;
    createdById: ID;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};