/*
 * unless otherwise noted:
 * money values are in total cents (integer) (e.g. 2000 = $20.00)
 * dates/timestamps use ISO 8601 date-time
 */

/*
 * statuses move in order (excluding VOID) and cannot move backwards
 * PAID and VOID are considered final, and no changes can be made in these states
 * voiding can be performed only by us, not the customer
 */
export type InvoiceStatus =
    | "DRAFT"
    | "ISSUED"
    | "PAID"
    | "VOID"; // voiding an invoice means it was either issued in error or some other circumstance has rendered it invalid

export type PaymentMethod =
    | "CASH"
    | "CARD"
    | "BANK_TRANSFER"
    | "OTHER";

/*
 * invoices are issued to customers to pay for their sales orders
 * the invoice should be automatically generated as a draft when a sales order is confirmed
 * status is automatically set to PAID once total = amountPaid
 * the money fields (subtotal, tax, discount, etc) are redundant with salesOrder but this is by design because real invoices behave as independent copies
 */
export type Invoice = {
    id: string;
    invoiceNumber: string;
    token: string; // used for public /invoice/[token]; must be absolutely unique; NOTE: public routes were cut from this project, so this goes unused
    salesOrderId: string;
    customerId: string;
    subtotal: number;
    taxRate: number; // percentage expressed as a decimal, e.g. 0.07 = 7% rate
    taxAmount: number; // (subtotal - discountAmount) * taxRate (rounded up)
    discountRate: number; // also a percentage like taxRate
    discountAmount: number; // subtotal * discountRate (rounded down)
    total: number;
    amountPaid: number;
    status: InvoiceStatus;
    paymentMethod: PaymentMethod | null; // null only if the payment method is not yet determined, and the invoice cannot progress to PAID in this state
    notes: string | null; // the customer may include notes, such as details for if they choose "other" as the payment method
    // action tracking
    issuedAt: string | null;
    issuedById: string | null;
    paidAt: string | null;
    voidedAt: string | null;
    voidedById: string | null;
    createdAt: string;
    updatedAt: string;
};