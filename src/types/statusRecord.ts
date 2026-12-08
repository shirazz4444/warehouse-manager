import type { ID, ISODateTime } from './common';
import type { PurchaseOrderStatus } from './purchaseOrder';
import type { SalesOrderStatus } from './salesOrder';
import type { StockTransferStatus } from './stockTransfer';
import type { InvoiceStatus } from './invoice';

export type StatusRecordReference =
    | "PURCHASE_ORDER"
    | "SALES_ORDER"
    | "STOCK_TRANSFER"
    | "INVOICE";

export type StatusRecordStatuses =
    | PurchaseOrderStatus
    | SalesOrderStatus
    | StockTransferStatus
    | InvoiceStatus;

/**
 * records are auto-generated whenever the status of an order, stock transfer, or invoice is changed by a user (either manually or implicitly)
 * does not record initial creation of objects
 */
export type StatusRecord = {
    id: ID;
    referenceType: StatusRecordReference;
    referenceId: ID; // ID of the changed object based on reference
    actorId: ID; // ID of the user that made/caused this change
    // newStatus and prevStatus should only be allowed to be statuses valid for the category, e.g. a PURCHASE_ORDER category means the statuses must pull from PurchaseOrderStatus
    newStatus: StatusRecordStatuses;
    prevStatus: StatusRecordStatuses;
    createdAt: ISODateTime;
    // records are automatically created and should not be editable, so no updatedAt
};