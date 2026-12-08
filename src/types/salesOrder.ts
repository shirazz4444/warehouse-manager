import { ID, ISODateTime, Money, Rate } from "./common";

/**
 * statuses move in order (excluding CANCELLED) and cannot move backwards
 * FULFILLED and CANCELLED are considered final, and no changes can be made in these states
 * an exception to the above rules: a status change may be reverted within 24 hours of making the change
 * cancellation can be performed by both us and the customer
 */
export type SalesOrderStatus =
    | "DRAFT"
    | "CONFIRMED"
    | "FULFILLED"
    | "CANCELLED";

export type SalesOrderItem = {
    id: ID;
    salesOrderId: ID;
    productId: ID;
    quantity: number; // # of units ordered; when the order status becomes FULFILLED, this value should be deducted from the warehouse's inventory for this product
    // product name/SKU and unit price are snapshots at order creation
    productName: string;
    productSku: string;
    unitPrice: Money; // the sellingPrice of this product at the time of order
    lineTotal: Money; // unitPrice * quantity
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};

export type SalesOrder = {
    id: ID;
    orderNumber: string;
    token: string; // used for public /orders/[token]; must be absolutely unique; use randomBytes(16).toString("hex") to generate
    customerId: ID | null;
    warehouseId: ID | null; // null if the order is not yet assigned to a warehouse for fulfillment, and the order cannot progress to CONFIRMED or FULFILLED in this state
    status: SalesOrderStatus;
    items: SalesOrderItem[];
    subtotal: Money;
    taxRate: Rate;
    taxAmount: Money;
    discount: Money;
    total: Money;
    notes: string | null; // issued by the customer to us
    confirmedAt: ISODateTime | null;
    fulfilledAt: ISODateTime | null;
    cancelledAt: ISODateTime | null;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};