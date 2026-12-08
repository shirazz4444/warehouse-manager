import { ID, Money, ISODateTime, Rate } from "./common";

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