/**
 * unless otherwise noted:
 * money values are in total cents (integer) (e.g. 2000 = $20.00)
 * dates/timestamps use ISO 8601 date-time
 */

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
    id: string;
    salesOrderId: string;
    productId: string;
    quantity: number; // # of units ordered; when the order status becomes FULFILLED, this value should be deducted from the warehouse's inventory for this product
    // product name/SKU and unit price are snapshots at order creation
    productName: string;
    productSku: string;
    unitPrice: number; // the sellingPrice of this product at the time of order
    createdAt: string;
    updatedAt: string;
};

/**
 * describes an order a customer placed for us to fulfill
 * an order cannot be fulfilled unless the warehouse has the required number of all ordered items
 */
export type SalesOrder = {
    id: string;
    orderNumber: string;
    token: string; // used for public /orders/[token]; must be absolutely unique; use randomBytes(16).toString("hex") to generate
    customerId: string;
    warehouseId: string | null; // null if the order is not yet assigned to a warehouse for fulfillment, and the order cannot progress to CONFIRMED or FULFILLED in this state
    status: SalesOrderStatus;
    items: SalesOrderItem[];
    subtotal: number;
    taxRate: number; // percentage expressed as a decimal, e.g. 0.07 = 7% rate
    taxAmount: number; // subtotal * taxRate (rounded up)
    discountRate: number; // also a percentage like taxRate
    discountAmount: number; // subtotal * discountRate (rounded down)
    total: number;
    notes: string | null; // issued by the customer to us
    // action tracking
    confirmedAt: string | null;
    confirmedById: string | null;
    fulfilledAt: string | null;
    fulfilledById: string | null;
    cancelledAt: string | null;
    cancelledById: string | null;
    createdAt: string;
    updatedAt: string;
};