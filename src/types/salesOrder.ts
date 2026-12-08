import { ID, ISODateTime, Money, Rate } from "./common";

/**
 * statuses move in order (excluding CANCELLED) and cannot move backwards
 * FULFILLED and CANCELLED are considered final, and no changes can be made in these states
 * cancellation can be performed by both us and the customer
 */
export type SalesOrderStatus =
    | "PENDING" // default status after the customer sends us the order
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

/**
 * describes an order a customer placed for us to fulfill
 * an order cannot be fulfilled unless the warehouse has the required number of all ordered items
 */
export type SalesOrder = {
    id: ID;
    orderNumber: string;
    token: string; // used for public /orders/[token]; must be absolutely unique; use randomBytes(16).toString("hex") to generate
    customerId: ID;
    warehouseId: ID | null; // null if the order is not yet assigned to a warehouse for fulfillment, and the order cannot progress to CONFIRMED or FULFILLED in this state
    status: SalesOrderStatus;
    items: SalesOrderItem[];
    subtotal: Money;
    taxRate: Rate;
    taxAmount: Money;
    discount: Money;
    total: Money;
    notes: string | null; // issued by the customer to us
    // action tracking
    confirmedAt: ISODateTime | null;
    confirmedById: ID | null;
    fulfilledAt: ISODateTime | null;
    fulfilledById: ID | null;
    cancelledAt: ISODateTime | null;
    cancelledById: ID | null;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};