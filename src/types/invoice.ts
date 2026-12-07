import { ID, ISODateTime, Money, Rate } from "./common";

export type InvoiceStatus =
    | "DRAFT"
    | "ISSUED"
    | "PAID"
    | "VOID"; // an invoice may be voided if it were issued in error or some other circumstance that renders it invalid. this should not be reversible.

export type PaymentMethod =
    | "CASH"
    | "CARD"
    | "BANK_TRANSFER"
    | "OTHER";

// invoices are issued to customers to pay for their sales orders
// the invoice should be automatically generated as a draft when a sales order is confirmed
export type Invoice = {
    id: ID;
    invoiceNumber: string;
    salesOrderId: ID;
    customerId: ID;
    subtotal: Money;
    taxRate: Rate;
    taxAmount: Money;
    discount: Money;
    total: Money;
    amountPaid: Money;
    balanceDue: Money;
    status: InvoiceStatus;
    paymentMethod: PaymentMethod | null; // null only if the payment method is not yet determined, and the invoice cannot progress to PAID in this state
    notes: string | null; // the customer may include notes, such as details for if they choose "other" as the payment method
    issuedAt: ISODateTime | null;
    issuedById: ID | null;
    paidAt: ISODateTime | null;
    voidedAt: ISODateTime | null;
    voidedById: ID | null;
    createdAt: ISODateTime;
    updatedAt: ISODateTime;
};