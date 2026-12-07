import { ID, Money, ISODateTime } from "./common";

export type PurchaseOrderStatus =
    | "DRAFT"
    | "PENDING"
    | "APPROVED"
    | "RECEIVED"
    | "CANCELLED";

export type PurchaseOrder = {
    id: ID;
    orderNumber: string;
    supplierId: ID;
    warehouseId: ID;
    status: PurchaseOrderStatus;
    items: PurchaseOrderItem[];
    subtotal: Money;
    taxRate: number; // e.g. 0.07 = 7% tax rate
    taxAmount: Money; // the actual tax amount calculated based on the subtotal and tax rate
    discount: Money;
    total: Money;
    notes: string | null;
    expectedAt: ISODateTime | null;
    approvedById: ID | null;
    approvedAt: ISODateTime | null;
    receivedById: ID | null;
    receivedAt: ISODateTime | null;
    cancelledById: ID | null;
    cancelledAt: ISODateTime | null;
    createdById: ID;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};

export type PurchaseOrderItem = {
    id: ID;
    purchaseOrderId: ID;
    productId: ID;
    quantity: number; // # of units ordered
    receivedQuantity: number; // actual # of units received (sometimes suppliers may provide shipments in multiple batches, or even just mess up and ship the wrong quantity)
    // product name/SKU and unit price are snapshots at order creation
    productName: string;
    productSku: string;
    unitPrice: Money;
    lineTotal: Money; // unitPrice * quantity
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};